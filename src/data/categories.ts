/** 
 * Service categories for TaskZA
 * All prices are illustrative estimates in South African Rands
 */
export type Category = {
  id: string
  title: string
  description: string
  icon: string
  startingPrice: string
}

export const categories: Category[] = [
  { id: "parcel-pickup", title: "Parcel Pickup", description: "Deliver parcels and packages quickly", icon: "Truck", startingPrice: "From R70" },
  { id: "shopping", title: "Shopping", description: "Grocery or item shopping for you", icon: "ShoppingBag", startingPrice: "From R80" },
  { id: "queue-standing", title: "Queue Standing", description: "Stand in line while you wait", icon: "Clock", startingPrice: "From R100" },
  { id: "document-delivery", title: "Document Delivery", description: "Important document transport", icon: "Folder", startingPrice: "From R50" },
  { id: "car-errands", title: "Car Errands", description: "Fuel, wash, or maintenance runs", icon: "Car", startingPrice: "From R120" },
  { id: "household-help", title: "Household Help", description: "Cleaning, organizing, or home tasks", icon: "Home", startingPrice: "From R60" },
  { id: "pharmacy-pickup", title: "Pharmacy Pickup", description: "Collect medication from clinic", icon: "Pill", startingPrice: "From R40" },
  { id: "pet-errands", title: "Pet Errands", description: "Vet visits, pet walking, grooming", icon: "Cat", startingPrice: "From R80" },
  { id: "custom-tasks", title: "Custom Tasks", description: "Tell us what you need - we'll match you", icon: "Square", startingPrice: "On request" },
]

/** 
 * Find a category by its ID 
 */
export function findCategory(id: string): Category | undefined {
  return categories.find((cat) => cat.id === id)
}