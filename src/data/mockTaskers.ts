/**
 * Demo tasker profiles for TaskZA
 * All ratings and verification statuses are clearly marked as mock data
 */
export type TaskerStatus = "online" | "offline"
export type Tasker = {
  id: string
  name: string
  city: string
  skills: string[]
  rating: number
  hourlyRate: number
  availability: TaskerStatus
  bio: string
  profileImage: string
  completedTasks: number
  verificationStatus: "verified" | "unverified"
  demo: boolean
}
export const mockTaskers: Tasker[] = [
  {
    id: "tasker-001",
    name: "Leon S.",
    city: "Pretoria",
    skills: ["Parcel Delivery", "Shopping", "Queue Standing"],
    rating: 4.9,
    hourlyRate: 85,
    availability: "online",
    bio: "Reliable tasker with 5+ years of experience in deliveries and shopping. Background-checked and verified.",
    profileImage: "/images/avatar-leon.png",
    completedTasks: 87,
    verificationStatus: "verified",
    demo: true,
  },
  {
    id: "tasker-002",
    name: "Anele T.",
    city: "Johannesburg",
    skills: ["Queue Standing", "Document Delivery", "Car Errands"],
    rating: 4.7,
    hourlyRate: 75,
    availability: "online",
    bio: "Detail-oriented tasker specializing in government office runs and document deliveries.",
    profileImage: "/images/avatar-anele.png",
    completedTasks: 63,
    verificationStatus: "unverified",
    demo: true,
  },
  {
    id: "tasker-003",
    name: "Sipho M.",
    city: "Midrand",
    skills: ["Shopping", "Household Help", "Pet Errands"],
    rating: 4.5,
    hourlyRate: 65,
    availability: "online",
    bio: "Helpful tasker skilled in shopping, household tasks, and pet errands. Friendly and reliable.",
    profileImage: "/images/avatar-sipho.png",
    completedTasks: 42,
    verificationStatus: "unverified",
    demo: true,
  },
  {
    id: "tasker-004",
    name: "Thandiwe M.",
    city: "Johannesburg",
    skills: ["Parcel Pickup", "Document Delivery", "Custom Tasks"],
    rating: 5.0,
    hourlyRate: 95,
    availability: "online",
    bio: "Top-rated tasker with perfect scores across 128 completed tasks. Expert in custom and specialized tasks.",
    profileImage: "/images/avatar-thandiwe.png",
    completedTasks: 128,
    verificationStatus: "verified",
    demo: true,
  },
  {
    id: "tasker-005",
    name: "Sipho M.",
    city: "Pretoria",
    skills: ["Pharmacy Pickup", "Shopping", "Queue Standing"],
    rating: 4.8,
    hourlyRate: 70,
    availability: "offline",
    bio: "Experienced tasker specializing in pharmacy pickups and essential shopping. Currently offline.",
    profileImage: "/images/avatar-sipho2.png",
    completedTasks: 91,
    verificationStatus: "verified",
    demo: true,
  },
]