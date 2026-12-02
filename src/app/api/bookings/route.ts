
import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import type { Address, BookingData } from '@/types/booking';
import { formatBookingAddress, isValidSouthAfricanPostalCode } from '@/lib/booking-address';

// Get today's date using South African time.
function getSaTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getDatabaseErrorMessage(error: any): string {
  return [
    error?.message,
    error?.details,
    error?.hint,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function hasRequiredAddressParts(address?: Address | null): boolean {
  return Boolean(
    typeof address?.streetAddress === 'string'
    && address.streetAddress.trim()
    && typeof address.suburb === 'string'
    && address.suburb.trim()
    && typeof address.city === 'string'
    && address.city.trim()
    && isValidSouthAfricanPostalCode(address.postalCode)
  );
}

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export async function POST(request: NextRequest) {
  try {
    // 1. Create authenticated Supabase server client.
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            // This route does not need to refresh the session.
            // The authenticated user is verified below.
          },
        },
      }
    );

    // 2. Verify the authenticated user.
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          error: 'Unauthenticated. Please sign in first.',
          code: 'UNAUTHENTICATED',
        },
        { status: 401 }
      );
    }

    // 3. Load the authoritative application role.
    // public.profiles uses id and role, NOT user_id/account_type.
    const { data: profile, error: profileError } =
      await supabase
        .from('profiles')
        .select('id, role')
        .eq('id', user.id)
        .maybeSingle();

    if (profileError) {
      console.error('Booking profile lookup failed:', {
        message: profileError.message,
        code: profileError.code,
        userId: user.id,
      });

      return NextResponse.json(
        {
          error: 'Unable to verify your account. Please try again.',
          code: 'PROFILE_LOOKUP_FAILED',
        },
        { status: 500 }
      );
    }

    if (!profile) {
      return NextResponse.json(
        {
          error: 'Your account profile could not be found.',
          code: 'PROFILE_NOT_FOUND',
        },
        { status: 403 }
      );
    }

    // 4. Enforce separate customer and tasker accounts.
    if (profile.role !== 'customer') {
      return NextResponse.json(
        {
          error:
            'Tasker accounts cannot create task requests. Please sign in with your customer account.',
          code: 'CUSTOMER_ACCOUNT_REQUIRED',
        },
        { status: 403 }
      );
    }

    // 5. Parse request payload.
    let bookingData: BookingData;

    try {
      bookingData = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: 'Invalid JSON payload.',
          code: 'INVALID_JSON',
        },
        { status: 400 }
      );
    }

    if (
      !bookingData ||
      typeof bookingData !== 'object' ||
      Array.isArray(bookingData)
    ) {
      return NextResponse.json(
        {
          error: 'Invalid booking data.',
          code: 'INVALID_BOOKING_DATA',
        },
        { status: 400 }
      );
    }

    // 6. Validate booking details.
    const validationErrors: string[] = [];

    if (!bookingData.categoryId?.trim()) {
      validationErrors.push('Category is required.');
    }

    if (!bookingData.taskTitle?.trim()) {
      validationErrors.push('Task title is required.');
    }

    if (!bookingData.preferredDate) {
      validationErrors.push('Preferred date is required.');
    } else {
      const selectedDate = bookingData.preferredDate;
      const today = getSaTodayIso();

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(selectedDate) ||
        selectedDate < today
      ) {
        validationErrors.push(
          'Please select today or a future date.'
        );
      }
    }

    if (!bookingData.preferredTime?.trim()) {
      validationErrors.push('Preferred time is required.');
    }

    if (!hasRequiredAddressParts(bookingData.pickupAddress)) {
      validationErrors.push(
        'Pickup address needs a street, suburb, city and four-digit postal code.'
      );
    }

    if (!hasRequiredAddressParts(bookingData.destinationAddress)) {
      validationErrors.push(
        'Destination address needs a street, suburb, city and four-digit postal code.'
      );
    }

    // 7. Validate pricing.
    const pricingMode = bookingData.pricingMode;

    if (
      pricingMode !== 'fixed' &&
      pricingMode !== 'negotiable'
    ) {
      validationErrors.push(
        'Please select a valid pricing option.'
      );
    }

    const offeredPrice = bookingData.offeredPrice;
    const maxBudget = bookingData.maxBudget;
    const estimatedPrice = bookingData.estimatedPrice;

    if (pricingMode === 'fixed') {
      if (
        typeof offeredPrice !== 'number' ||
        !Number.isFinite(offeredPrice) ||
        offeredPrice <= 0
      ) {
        validationErrors.push(
          'Please enter a valid fixed offered price.'
        );
      }
    }

    if (pricingMode === 'negotiable') {
      if (
        typeof maxBudget !== 'number' ||
        !Number.isFinite(maxBudget) ||
        maxBudget <= 0
      ) {
        validationErrors.push(
          'Please enter a valid maximum budget.'
        );
      }

      if (
        estimatedPrice !== undefined &&
        estimatedPrice !== null &&
        (
          typeof estimatedPrice !== 'number' ||
          !Number.isFinite(estimatedPrice) ||
          estimatedPrice <= 0
        )
      ) {
        validationErrors.push(
          'The estimated starting price must be valid.'
        );
      }
    }

    if (validationErrors.length > 0) {
      return NextResponse.json(
        {
          error: validationErrors[0],
          code: 'VALIDATION_ERROR',
        },
        { status: 400 }
      );
    }

    // 8. Build details JSONB.
    // Pricing values remain in their dedicated database columns.
    const pickupInstructions = cleanText(bookingData.pickupAddress?.accessInstructions);
    const destinationInstructions = cleanText(bookingData.destinationAddress?.accessInstructions);
    const specialInstructions = [
      cleanText(bookingData.specialInstructions),
      pickupInstructions ? `Pickup delivery instructions: ${pickupInstructions}` : '',
      destinationInstructions ? `Destination delivery instructions: ${destinationInstructions}` : '',
    ].filter(Boolean).join('\n');

    const details = {
      preferredDate: bookingData.preferredDate,
      preferredTime: bookingData.preferredTime,
      customDetails: bookingData.customDetails || '',
      handling: bookingData.handling || 'standard',
      urgency: bookingData.urgency || 'standard',
      pickupSuburb: bookingData.pickupAddress?.suburb?.trim() || '',
      pickupCity: bookingData.pickupAddress?.city?.trim() || '',
      pickupPostalCode: bookingData.pickupAddress?.postalCode?.trim() || '',
      destinationSuburb: bookingData.destinationAddress?.suburb?.trim() || '',
      destinationCity: bookingData.destinationAddress?.city?.trim() || '',
      destinationPostalCode: bookingData.destinationAddress?.postalCode?.trim() || '',
      specialInstructions,
    };

    // 9. Create task and configure pricing atomically.
    const { data: taskId, error } = await supabase.rpc(
      'create_task_with_pricing',
      {
        p_category_id: bookingData.categoryId,
        p_title: bookingData.taskTitle.trim(),
        p_description: bookingData.taskDescription || null,
        p_pickup_address: formatBookingAddress(bookingData.pickupAddress),
        p_destination_address: formatBookingAddress(bookingData.destinationAddress),
        p_details: details,
        p_pricing_mode: pricingMode,
        p_offered_price:
          pricingMode === 'fixed' ? offeredPrice : null,
        p_max_budget:
          pricingMode === 'negotiable' ? maxBudget : null,
        p_estimated_price:
          pricingMode === 'negotiable'
            ? estimatedPrice ?? null
            : null,
      }
    );

    // 10. Handle database errors.
    if (error || !taskId) {
      const databaseMessage = getDatabaseErrorMessage(error);

      console.error('Atomic booking RPC error:', {
        message: error?.message,
        details: error?.details,
        hint: error?.hint,
        code: error?.code,
        taskId,
        userId: user.id,
      });

      // Database security remains the final authority.
      if (databaseMessage.includes('customer_role_required')) {
        return NextResponse.json(
          {
            error:
              'Only customer accounts can create task requests.',
            code: 'CUSTOMER_ACCOUNT_REQUIRED',
          },
          { status: 403 }
        );
      }

      if (databaseMessage.includes('unauthenticated')) {
        return NextResponse.json(
          {
            error: 'Your session has expired. Please sign in again.',
            code: 'UNAUTHENTICATED',
          },
          { status: 401 }
        );
      }

      return NextResponse.json(
        {
          error:
            process.env.NODE_ENV === 'development'
              ? error?.message ||
                'The booking database function returned no task ID.'
              : 'Failed to submit booking. Please try again.',
          code:
            process.env.NODE_ENV === 'development'
              ? error?.code
              : 'BOOKING_CREATION_FAILED',
        },
        { status: 500 }
      );
    }

    // 11. Return successful task creation.
    return NextResponse.json(
      {
        success: true,
        taskId,
        status: 'pending',
        message:
          'Your task request has been submitted successfully.',
      },
      { status: 201 }
    );

  } catch (err: unknown) {
    console.error('Booking submission error:', err);

    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === 'development' &&
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred. Please try again.',
        code: 'INTERNAL_SERVER_ERROR',
      },
      { status: 500 }
    );
  }
}
