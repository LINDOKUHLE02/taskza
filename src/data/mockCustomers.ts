/**
 * Demo customer profiles for TaskZA
 * All customer data is simulated demo data
 */
export type Customer = {
  id: string
  name: string
  city: string
  avatar: string
  completedTasks: number
  totalSpent: number
  rating: number
  demo: boolean
}
export const mockCustomers: Customer[] = [
  {
    id: "cust-001",
    name: "Thandiwe M.",
    city: "Pretoria",
    avatar: "/images/avatar-thandiwe.png",
    completedTasks: 5,
    totalSpent: 350,
    rating: 4.9,
    demo: true,
  },
  {
    id: "cust-002",
    name: "Mr D.",
    city: "Johannesburg",
    avatar: "/images/avatar-mrd.png",
    completedTasks: 2,
    totalSpent: 240,
    rating: 4.7,
    demo: true,
  },
  {
    id: "cust-003",
    name: "Sarah K.",
    city: "Pretoria",
    avatar: "/images/avatar-sarah.png",
    completedTasks: 8,
    totalSpent: 560,
    rating: 4.8,
    demo: true,
  },
  {
    id: "cust-004",
    name: "Prof. Johnson",
    city: "Pretoria",
    avatar: "/images/avatar-prof.png",
    completedTasks: 3,
    totalSpent: 195,
    rating: 4.9,
    demo: true,
  },
  {
    id: "cust-005",
    name: "David L.",
    city: "Johannesburg",
    avatar: "/images/avatar-david.png",
    completedTasks: 1,
    totalSpent: 120,
    rating: 4.5,
    demo: true,
  },
]