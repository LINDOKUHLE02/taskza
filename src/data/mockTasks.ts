/**
 * Demo tasks for TaskZA
 * All tasker assignments and prices are simulated demo data
 */

export type TaskStatus =
  // Database authoritative statuses (used by Supabase RPCs and policies)
  | "pending"
  | "accepted"
  | "in_progress"
  | "completed"
  | "cancelled";


export type TaskType = "instant" | "posted"

export type PricingMode = "fixed" | "negotiable"

export type Task = {
  id: string
  title: string
  categoryId: string
  description: string
  location: string
  pickupAddress?: string
  destinationAddress?: string
  price: number
  status: TaskStatus
  type: TaskType
  customerName: string
  customerId: string
  customerPhoto?: string
  taskerId?: string
  taskerName?: string
  pricingMode?: PricingMode
  notes?: Array<{
    id: string
    price: number
    message: string
    taskerId?: string
    taskerName?: string
    createdAt?: Date
    status?: "pending" | "accepted" | "rejected" | "expired"
  }>
  latestOffer?: {
    price: number
    message: string
    taskerId?: string
    taskerName?: string
    createdAt: Date
    status: "pending" | "accepted" | "rejected" | "expired"
  }
  customerDecision?: "accepted" | "declined" | "renegotiation"
  createdAt: Date
  expiresAt?: Date
  offeredAt?: Date
  acceptedAt?: Date
  completedAt?: Date
}

export const mockTasks: Task[] = [
  {
    id: "task-1",
    title: "Parcel Pickup & Delivery",
    categoryId: "parcel-pickup",
    description: "Need a parcel picked up from the post office in Centurion and delivered to an address in Pretoria CBD. Package is medium-sized, about 5kg.",
    location: "Centurion to Pretoria CBD",
    price: 150,
    status: "searching",
    type: "posted",
    customerName: "Sarah M.",
    customerId: "customer-1",
    customerPhoto: "/images/customers/sarah.jpg",
    pricingMode: "negotiable",
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    expiresAt: new Date(Date.now() + 22 * 60 * 60 * 1000),
  },
  {
    id: "task-2",
    title: "Queue Standing - Home Affairs",
    categoryId: "queue-standing",
    description: "Stand in queue at Home Affairs Pretoria for ID renewal. Estimated wait time 3-4 hours. Must have own chair and water.",
    location: "Home Affairs, Pretoria",
    price: 200,
    status: "searching",
    type: "posted",
    customerName: "James T.",
    customerId: "customer-2",
    customerPhoto: "/images/customers/james.jpg",
    pricingMode: "fixed",
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000),
    expiresAt: new Date(Date.now() + 19 * 60 * 60 * 1000),
  },
  {
    id: "task-3",
    title: "Grocery Shopping",
    categoryId: "shopping",
    description: "Buy weekly groceries from Pick n Pay Menlyn. List includes milk, bread, eggs, vegetables, and cleaning supplies. Budget R400 for groceries separate.",
    location: "Pick n Pay Menlyn, Pretoria",
    price: 120,
    status: "searching",
    type: "posted",
    customerName: "Nomsa K.",
    customerId: "customer-3",
    customerPhoto: "/images/customers/nomsa.jpg",
    pricingMode: "negotiable",
    createdAt: new Date(Date.now() - 8 * 60 * 60 * 1000),
    expiresAt: new Date(Date.now() + 16 * 60 * 60 * 1000),
  },
  {
    id: "task-4",
    title: "Document Delivery",
    categoryId: "document-delivery",
    description: "Deliver important legal documents from law firm in Sandton to client in Rosebank. Documents are confidential and must be signed for.",
    location: "Sandton to Rosebank",
    price: 180,
    status: "searching",
    type: "posted",
    customerName: "David L.",
    customerId: "customer-4",
    customerPhoto: "/images/customers/david.jpg",
    pricingMode: "fixed",
    createdAt: new Date(Date.now() - 1 * 60 * 60 * 1000),
    expiresAt: new Date(Date.now() + 23 * 60 * 60 * 1000),
  },
  {
    id: "task-5",
    title: "Pharmacy Pickup",
    categoryId: "pharmacy-pickup",
    description: "Collect chronic medication from Clicks Pharmacy in Lynnwood Mall. Prescription is ready for collection.",
    location: "Clicks Lynnwood Mall, Pretoria",
    price: 90,
    status: "searching",
    type: "posted",
    customerName: "Thandiwe S.",
    customerId: "customer-5",
    customerPhoto: "/images/customers/thandiwe.jpg",
    pricingMode: "negotiable",
    createdAt: new Date(Date.now() - 10 * 60 * 60 * 1000),
    expiresAt: new Date(Date.now() + 14 * 60 * 60 * 1000),
  },
  {
    id: "task-6",
    title: "Car Wash & Fuel",
    categoryId: "car-errands",
    description: "Take car for wash and fuel up at Engen garage in Arcadia. Car is a Toyota Corolla, needs full tank and exterior wash.",
    location: "Engen Arcadia, Pretoria",
    price: 110,
    status: "searching",
    type: "posted",
    customerName: "Mike R.",
    customerId: "customer-6",
    customerPhoto: "/images/customers/mike.jpg",
    pricingMode: "fixed",
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
    expiresAt: new Date(Date.now() + 21 * 60 * 60 * 1000),
  },
];