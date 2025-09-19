import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import { 
  registerUserInputSchema, 
  loginUserInputSchema,
  createConversationInputSchema,
  sendMessageInputSchema,
  updateProgressInputSchema,
  updateUserLevelInputSchema,
  updateUserProfileInputSchema
} from './schema';

// Import handlers
import { registerUser } from './handlers/register_user';
import { loginUser } from './handlers/login_user';
import { getTopics } from './handlers/get_topics';
import { getTopicsByLevel } from './handlers/get_topics_by_level';
import { createConversation } from './handlers/create_conversation';
import { sendMessage } from './handlers/send_message';
import { getConversationMessages } from './handlers/get_conversation_messages';
import { getUserConversations } from './handlers/get_user_conversations';
import { getUserProgress } from './handlers/get_user_progress';
import { updateUserProgress } from './handlers/update_user_progress';
import { updateUserLevel } from './handlers/update_user_level';
import { updateUserProfile } from './handlers/update_user_profile';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Authentication routes
  register: publicProcedure
    .input(registerUserInputSchema)
    .mutation(({ input }) => registerUser(input)),

  login: publicProcedure
    .input(loginUserInputSchema)
    .mutation(({ input }) => loginUser(input)),

  // Topic management routes
  getTopics: publicProcedure
    .query(() => getTopics()),

  getTopicsByLevel: publicProcedure
    .input(z.object({ level: z.number().int().min(1).max(3) }))
    .query(({ input }) => getTopicsByLevel(input.level)),

  // Conversation routes
  createConversation: publicProcedure
    .input(createConversationInputSchema)
    .mutation(({ input }) => createConversation(input)),

  sendMessage: publicProcedure
    .input(sendMessageInputSchema)
    .mutation(({ input }) => sendMessage(input)),

  getConversationMessages: publicProcedure
    .input(z.object({ conversationId: z.number() }))
    .query(({ input }) => getConversationMessages(input.conversationId)),

  getUserConversations: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUserConversations(input.userId)),

  // Progress tracking routes
  getUserProgress: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUserProgress(input.userId)),

  updateUserProgress: publicProcedure
    .input(updateProgressInputSchema)
    .mutation(({ input }) => updateUserProgress(input)),

  // User management routes
  updateUserLevel: publicProcedure
    .input(updateUserLevelInputSchema)
    .mutation(({ input }) => updateUserLevel(input)),

  updateUserProfile: publicProcedure
    .input(updateUserProfileInputSchema)
    .mutation(({ input }) => updateUserProfile(input)),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`ILEXBOT TRPC server listening at port: ${port}`);
  console.log(`Health check available at: http://localhost:${port}/healthcheck`);
}

start();