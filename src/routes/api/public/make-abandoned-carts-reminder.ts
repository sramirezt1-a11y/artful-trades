import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/make-abandoned-carts-reminder")({
  server: { handlers: { POST: async ({ request }) => {
    const { handleCartReminderRequest } = await import("@/lib/abandoned-cart-reminders");
    return handleCartReminderRequest(request);
  } } },
});