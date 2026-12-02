"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  ReactNode,
} from "react";

import { BookingData } from "@/types/booking";
import {
  saveToLocalStorage,
  loadFromLocalStorage,
} from "@/lib/storage";

interface BookingContextValue {
  data: BookingData;
  updateData: (patch: Partial<BookingData>) => void;
  setStep: (step: number) => void;
  step: number;
  reset: () => void;
}

const STORAGE_KEY = "taskza_booking_draft";

const initialData: BookingData = {
  categoryId: "",
  categoryTitle: "",
  taskTitle: "",
  taskDescription: "",
  taskType: "posted",
  urgency: "standard",
  preferredDate: "",
  preferredTime: "",
  pricingMode: "fixed",
  offeredPrice: undefined,
  maxBudget: undefined,
  estimatedPrice: undefined,
  customDetails: "",
};

const BookingContext = createContext<BookingContextValue | undefined>(
  undefined
);

export const BookingProvider = ({
  children,
  initialData: initial = initialData,
}: {
  children: ReactNode;
  initialData?: Partial<BookingData>;
}) => {
  const [data, setData] = useState<BookingData>({
    ...initialData,
    ...initial,
  });

  const [step, setStepState] = useState(0);
  const [loaded, setLoaded] = useState(false);

  // Restore the saved booking draft.
  useEffect(() => {
    const saved = loadFromLocalStorage<{
      data?: Partial<BookingData>;
      step?: number;
    }>(STORAGE_KEY);

    if (saved?.data) {
      setData((prev) => ({
        ...prev,
        ...saved.data,
      }));
    }

    if (typeof saved?.step === "number") {
      setStepState(saved.step);
    }

    setLoaded(true);
  }, []);

  // Persist booking data and progress.
  useEffect(() => {
    if (!loaded) return;

    saveToLocalStorage(STORAGE_KEY, {
      data,
      step,
    });
  }, [loaded, data, step]);

  // Update only the supplied booking fields.
  const updateData = useCallback((patch: Partial<BookingData>) => {
    setData((prev) => ({
      ...prev,
      ...patch,
    }));
  }, []);

  // Update the current booking step.
  const setStep = useCallback((next: number) => {
    setStepState(next);
  }, []);

  // Reset booking data and remove the saved draft.
  const reset = useCallback(() => {
    const resetData: BookingData = {
      ...initialData,
      ...initial,
    };

    setData(resetData);
    setStepState(0);

    saveToLocalStorage(STORAGE_KEY, {
      data: resetData,
      step: 0,
    });
  }, [initial]);

  const value = useMemo(
    () => ({
      data,
      updateData,
      setStep,
      step,
      reset,
    }),
    [data, updateData, setStep, step, reset]
  );

  return (
    <BookingContext.Provider value={value}>
      {children}
    </BookingContext.Provider>
  );
};

export const useLocationContext = () => {
  const ctx = useContext(BookingContext);

  if (!ctx) {
    throw new Error(
      "useLocationContext must be used within BookingProvider"
    );
  }

  return ctx;
};

export const useBooking = useLocationContext;