import { Realtime, RealtimeResponseEvent } from "appwrite"

// Test type
const r = new Realtime(null as any)
const sub = r.subscribe("channel", (event) => {
  console.log(event.events)
})