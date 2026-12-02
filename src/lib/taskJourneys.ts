
export type JourneyMilestone = {
  key: string
  label: string
  description: string
  actionLabel: string
  customerMessage: string
}

export type TaskJourneyConfig = {
  categoryId: string
  title: string
  milestones: JourneyMilestone[]
}

const milestone = (
  key: string,
  label: string,
  description: string,
  actionLabel: string,
  customerMessage: string
): JourneyMilestone => ({
  key,
  label,
  description,
  actionLabel,
  customerMessage,
})

export const taskJourneys: Record<string, TaskJourneyConfig> = {
  "parcel-pickup": {
    categoryId: "parcel-pickup",
    title: "Parcel delivery",
    milestones: [
      milestone("heading_to_collection", "On the way to collection", "The tasker is travelling to collect your parcel.", "I'm on my way to collection", "Your tasker is on the way to collect your parcel."),
      milestone("arrived_at_collection", "Arrived at collection", "The tasker has reached the collection point.", "I've arrived at collection", "Your tasker has arrived at the collection point."),
      milestone("parcel_collected", "Parcel collected", "The parcel has been collected.", "I've collected the parcel", "Your parcel has been collected."),
      milestone("heading_to_delivery", "On the way to delivery", "The tasker is travelling to your delivery address.", "I'm on my way to deliver", "Your tasker is on the way to deliver your parcel."),
      milestone("arrived_at_delivery", "Arrived at delivery", "The tasker has reached the delivery point.", "I've arrived at delivery", "Your tasker has arrived at the delivery address."),
      milestone("parcel_delivered", "Parcel delivered", "The parcel has been handed over.", "I've delivered the parcel", "Your parcel has been delivered."),
    ],
  },

  shopping: {
    categoryId: "shopping",
    title: "Shopping journey",
    milestones: [
      milestone("heading_to_store", "On the way to the store", "The tasker is travelling to the store.", "I'm on my way to the store", "Your tasker is on the way to the store."),
      milestone("arrived_at_store", "Arrived at the store", "The tasker has reached the store.", "I've arrived at the store", "Your tasker has arrived at the store."),
      milestone("shopping_started", "Shopping in progress", "The tasker has started shopping for your items.", "I've started shopping", "Your shopping is now in progress."),
      milestone("shopping_completed", "Shopping completed", "The requested shopping has been completed.", "I've finished shopping", "Your tasker's shopping is complete."),
      milestone("heading_to_customer", "On the way to you", "The tasker is bringing your shopping to you.", "I'm on my way to you", "Your tasker is on the way with your shopping."),
      milestone("arrived_at_customer", "Arrived at your address", "The tasker has reached your address.", "I've arrived at your address", "Your tasker has arrived with your shopping."),
      milestone("shopping_handed_over", "Shopping handed over", "Your shopping has been handed over.", "I've handed over your shopping", "Your shopping has been handed over."),
    ],
  },

  "queue-standing": {
    categoryId: "queue-standing",
    title: "Queue assistance",
    milestones: [
      milestone("heading_to_location", "On the way", "The tasker is travelling to the requested location.", "I'm on my way", "Your tasker is on the way."),
      milestone("arrived_at_location", "Arrived at location", "The tasker has reached the location.", "I've arrived", "Your tasker has arrived at the location."),
      milestone("queue_joined", "Queue joined", "The tasker has joined the queue.", "I've joined the queue", "Your tasker has joined the queue."),
      milestone("waiting_in_queue", "Waiting in queue", "The tasker is still waiting in the queue.", "I'm still waiting in the queue", "Your tasker is still waiting in the queue."),
      milestone("service_completed", "Queue task completed", "The requested queue or service process has been completed.", "The service is complete", "The queue task has been completed."),
    ],
  },

  "document-delivery": {
    categoryId: "document-delivery",
    title: "Document delivery",
    milestones: [
      milestone("heading_to_collection", "On the way to collection", "The tasker is travelling to collect the documents.", "I'm on my way to collect", "Your tasker is on the way to collect your documents."),
      milestone("arrived_at_collection", "Arrived at collection", "The tasker has reached the collection point.", "I've arrived at collection", "Your tasker has arrived at the document collection point."),
      milestone("documents_collected", "Documents collected", "The documents have been collected.", "I've collected the documents", "Your documents have been collected."),
      milestone("heading_to_recipient", "On the way to recipient", "The tasker is travelling to the recipient.", "I'm on my way to deliver", "Your tasker is on the way with your documents."),
      milestone("arrived_at_recipient", "Arrived at recipient", "The tasker has reached the recipient.", "I've arrived at the recipient", "Your tasker has arrived at the delivery point."),
      milestone("documents_delivered", "Documents delivered", "The documents have been handed over.", "I've handed over the documents", "Your documents have been delivered."),
    ],
  },

  "car-errands": {
    categoryId: "car-errands",
    title: "Car errand",
    milestones: [
      milestone("heading_to_service", "On the way to service location", "The tasker is travelling to the service location.", "I'm on my way", "Your tasker is on the way to the service location."),
      milestone("arrived_at_service", "Arrived at service location", "The tasker has reached the service location.", "I've arrived", "Your tasker has arrived at the service location."),
      milestone("service_started", "Service in progress", "The requested car service or errand has started.", "I've started the service", "Your car errand is now in progress."),
      milestone("service_completed", "Service completed", "The requested service or errand is complete.", "The service is complete", "Your car errand has been completed."),
      milestone("vehicle_handover", "Vehicle handover completed", "The vehicle has been handed back, where applicable.", "I've handed the vehicle back", "The vehicle handover has been completed."),
    ],
  },

  "household-help": {
    categoryId: "household-help",
    title: "Household assistance",
    milestones: [
      milestone("heading_to_customer", "On the way to you", "The tasker is travelling to your home.", "I'm on my way", "Your tasker is on the way to your home."),
      milestone("arrived_at_customer", "Arrived at your home", "The tasker has arrived at your address.", "I've arrived", "Your tasker has arrived at your home."),
      milestone("work_started", "Work started", "The requested household work has started.", "I've started the work", "Your household task is now in progress."),
      milestone("work_completed", "Work completed", "The requested household work is complete.", "I've completed the work", "Your household task has been completed."),
      milestone("handover_completed", "Handover completed", "The tasker has completed the handover.", "I've completed the handover", "The task handover has been completed."),
    ],
  },

  "pharmacy-pickup": {
    categoryId: "pharmacy-pickup",
    title: "Pharmacy collection",
    milestones: [
      milestone("heading_to_pharmacy", "On the way to pharmacy", "The tasker is travelling to the pharmacy.", "I'm on my way to the pharmacy", "Your tasker is on the way to the pharmacy."),
      milestone("arrived_at_pharmacy", "Arrived at pharmacy", "The tasker has reached the pharmacy.", "I've arrived at the pharmacy", "Your tasker has arrived at the pharmacy."),
      milestone("medication_collected", "Collection confirmed", "The requested items have been collected.", "I've collected the items", "Your pharmacy items have been collected."),
      milestone("heading_to_customer", "On the way to you", "The tasker is travelling to your address.", "I'm on my way to you", "Your tasker is on the way with your items."),
      milestone("arrived_at_customer", "Arrived at your address", "The tasker has reached your address.", "I've arrived at your address", "Your tasker has arrived with your items."),
      milestone("medication_handed_over", "Items handed over", "The collected items have been handed over.", "I've handed over the items", "Your pharmacy items have been handed over."),
    ],
  },

  "pet-errands": {
    categoryId: "pet-errands",
    title: "Pet assistance",
    milestones: [
      milestone("heading_to_customer", "On the way to you", "The tasker is travelling to your address.", "I'm on my way", "Your tasker is on the way."),
      milestone("arrived_at_customer", "Arrived at your address", "The tasker has arrived.", "I've arrived", "Your tasker has arrived."),
      milestone("pet_collected", "Pet collected / service started", "The pet has been collected or the requested service has started.", "I've collected your pet / started the service", "Your pet's task has started."),
      milestone("service_in_progress", "Service in progress", "The requested pet service is underway.", "The service is in progress", "Your pet's service is in progress."),
      milestone("service_completed", "Service completed", "The requested service has been completed.", "The service is complete", "Your pet's service has been completed."),
      milestone("pet_returned", "Pet returned / handover", "Your pet has been returned or handed over.", "I've returned your pet", "Your pet has been returned."),
    ],
  },

  "custom-tasks": {
    categoryId: "custom-tasks",
    title: "Custom task",
    milestones: [
      milestone("heading_to_task", "On the way", "The tasker is travelling to the task location.", "I'm on my way", "Your tasker is on the way."),
      milestone("arrived_at_task", "Arrived at location", "The tasker has reached the task location.", "I've arrived", "Your tasker has arrived."),
      milestone("work_started", "Work started", "The tasker has started the requested work.", "I've started the task", "Your task is now in progress."),
      milestone("work_in_progress", "Work in progress", "The task is still underway.", "The task is in progress", "Your task is still in progress."),
      milestone("work_completed", "Work completed", "The requested work has been completed.", "I've completed the work", "Your tasker has completed the requested work."),
    ],
  },
}

export function getTaskJourney(categoryId?: string | null): TaskJourneyConfig {
  if (categoryId && taskJourneys[categoryId]) {
    return taskJourneys[categoryId]
  }

  return taskJourneys["custom-tasks"]
}

export function getNextJourneyMilestone(
  categoryId: string | null | undefined,
  completedKeys: string[]
): JourneyMilestone | null {
  const journey = getTaskJourney(categoryId)

  return (
    journey.milestones.find(
      (item) => !completedKeys.includes(item.key)
    ) ?? null
  )
}

export function isJourneyComplete(
  categoryId: string | null | undefined,
  completedKeys: string[]
): boolean {
  const journey = getTaskJourney(categoryId)

  return journey.milestones.every(
    (item) => completedKeys.includes(item.key)
  )
}
