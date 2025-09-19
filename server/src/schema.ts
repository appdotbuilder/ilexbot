import { z } from 'zod';

// User schema
export const userSchema = z.object({
  id: z.number(),
  email: z.string().email(),
  password_hash: z.string(),
  username: z.string(),
  current_level: z.number().int().min(1).max(3),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Input schema for user registration
export const registerUserInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  username: z.string().min(3).max(50)
});

export type RegisterUserInput = z.infer<typeof registerUserInputSchema>;

// Input schema for user login
export const loginUserInputSchema = z.object({
  email: z.string().email(),
  password: z.string()
});

export type LoginUserInput = z.infer<typeof loginUserInputSchema>;

// Learning topic schema
export const topicSchema = z.object({
  id: z.number(),
  level: z.number().int().min(1).max(3),
  name: z.string(),
  description: z.string(),
  created_at: z.coerce.date()
});

export type Topic = z.infer<typeof topicSchema>;

// User progress schema
export const userProgressSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  topic_id: z.number(),
  completion_status: z.enum(['not_started', 'in_progress', 'completed']),
  score: z.number().nullable(),
  completed_at: z.coerce.date().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type UserProgress = z.infer<typeof userProgressSchema>;

// Chat conversation schema
export const conversationSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  topic_id: z.number(),
  title: z.string(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Conversation = z.infer<typeof conversationSchema>;

// Chat message schema
export const messageSchema = z.object({
  id: z.number(),
  conversation_id: z.number(),
  sender_type: z.enum(['user', 'bot']),
  content: z.string(),
  grammar_corrections: z.string().nullable(),
  vocabulary_suggestions: z.string().nullable(),
  created_at: z.coerce.date()
});

export type Message = z.infer<typeof messageSchema>;

// Input schema for creating conversation
export const createConversationInputSchema = z.object({
  user_id: z.number(),
  topic_id: z.number(),
  title: z.string()
});

export type CreateConversationInput = z.infer<typeof createConversationInputSchema>;

// Input schema for sending message
export const sendMessageInputSchema = z.object({
  conversation_id: z.number(),
  content: z.string()
});

export type SendMessageInput = z.infer<typeof sendMessageInputSchema>;

// Input schema for updating user progress
export const updateProgressInputSchema = z.object({
  user_id: z.number(),
  topic_id: z.number(),
  completion_status: z.enum(['not_started', 'in_progress', 'completed']),
  score: z.number().optional()
});

export type UpdateProgressInput = z.infer<typeof updateProgressInputSchema>;

// Input schema for updating user level
export const updateUserLevelInputSchema = z.object({
  user_id: z.number(),
  new_level: z.number().int().min(1).max(3)
});

export type UpdateUserLevelInput = z.infer<typeof updateUserLevelInputSchema>;

// Response schema for authentication
export const authResponseSchema = z.object({
  user: userSchema,
  token: z.string().optional() // JWT token if implemented
});

export type AuthResponse = z.infer<typeof authResponseSchema>;

// User profile update schema
export const updateUserProfileInputSchema = z.object({
  user_id: z.number(),
  username: z.string().min(3).max(50).optional(),
  current_level: z.number().int().min(1).max(3).optional()
});

export type UpdateUserProfileInput = z.infer<typeof updateUserProfileInputSchema>;