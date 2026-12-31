import { accountsReady, auth } from "@/lib/account/auth";

const handler = (request: Request) => (accountsReady() ? auth().handler(request) : new Response("Accounts are not set up here.", { status: 503 }));

export { handler as GET, handler as POST };
