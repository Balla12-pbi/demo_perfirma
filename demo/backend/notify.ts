// Notifications in the demo: nobody is emailed or messaged; each call does nothing.
export async function notifyThread (..._a: unknown[]) { return 0 }
export async function notifyRunSentBack (..._a: unknown[]) { return 0 }
export async function remindRuns (..._a: unknown[]) { return { sent: 0, configured: false } as any }
export async function dispatchTicket (..._a: unknown[]) { return null as any }
