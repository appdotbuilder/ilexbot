import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, topicsTable, conversationsTable, messagesTable } from '../db/schema';
import { type SendMessageInput } from '../schema';
import { sendMessage } from '../handlers/send_message';
import { eq, and } from 'drizzle-orm';

describe('sendMessage', () => {
  let testUserId: number;
  let testTopicId: number;
  let testConversationId: number;

  beforeEach(async () => {
    await createDB();

    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        username: 'testuser',
        current_level: 2
      })
      .returning()
      .execute();
    testUserId = userResult[0].id;

    // Create test topic
    const topicResult = await db.insert(topicsTable)
      .values({
        level: 2,
        name: 'Daily Conversations',
        description: 'Practice everyday conversation skills'
      })
      .returning()
      .execute();
    testTopicId = topicResult[0].id;

    // Create test conversation
    const conversationResult = await db.insert(conversationsTable)
      .values({
        user_id: testUserId,
        topic_id: testTopicId,
        title: 'Test Conversation'
      })
      .returning()
      .execute();
    testConversationId = conversationResult[0].id;
  });

  afterEach(resetDB);

  const testInput: SendMessageInput = {
    conversation_id: 0, // Will be set in tests
    content: 'Hello, I want to practice my English today!'
  };

  it('should create user message successfully', async () => {
    const input = { ...testInput, conversation_id: testConversationId };
    const result = await sendMessage(input);

    // Verify user message properties
    expect(result.id).toBeDefined();
    expect(result.conversation_id).toEqual(testConversationId);
    expect(result.sender_type).toEqual('user');
    expect(result.content).toEqual('Hello, I want to practice my English today!');
    expect(result.grammar_corrections).toBeNull();
    expect(result.vocabulary_suggestions).toBeNull();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save user message to database', async () => {
    const input = { ...testInput, content: 'This is a test message' };
    input.conversation_id = testConversationId;

    const result = await sendMessage(input);

    // Query user message from database
    const userMessages = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.id, result.id))
      .execute();

    expect(userMessages).toHaveLength(1);
    const userMessage = userMessages[0];
    expect(userMessage.conversation_id).toEqual(testConversationId);
    expect(userMessage.sender_type).toEqual('user');
    expect(userMessage.content).toEqual('This is a test message');
    expect(userMessage.grammar_corrections).toBeNull();
    expect(userMessage.vocabulary_suggestions).toBeNull();
  });

  it('should create bot response with grammar corrections', async () => {
    const input = {
      conversation_id: testConversationId,
      content: 'hello world' // No capitalization, no punctuation
    };

    await sendMessage(input);

    // Query bot message from database
    const botMessages = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.sender_type, 'bot'))
      .execute();

    expect(botMessages).toHaveLength(1);
    const botMessage = botMessages[0];
    expect(botMessage.sender_type).toEqual('bot');
    expect(botMessage.content).toBeDefined();
    expect(botMessage.grammar_corrections).toContain('capitalize');
    expect(botMessage.grammar_corrections).toContain('punctuation');
  });

  it('should create bot response with vocabulary suggestions based on user level', async () => {
    const input = {
      conversation_id: testConversationId,
      content: 'The food was very good today.'
    };

    await sendMessage(input);

    // Query bot message from database
    const botMessages = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.sender_type, 'bot'))
      .execute();

    expect(botMessages).toHaveLength(1);
    const botMessage = botMessages[0];
    expect(botMessage.vocabulary_suggestions).toContain('very');
    expect(botMessage.vocabulary_suggestions).toContain('specific adjectives');
  });

  it('should generate appropriate bot response based on topic and user level', async () => {
    const input = {
      conversation_id: testConversationId,
      content: 'I love learning new languages!'
    };

    await sendMessage(input);

    // Query bot message from database
    const botMessages = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.sender_type, 'bot'))
      .execute();

    expect(botMessages).toHaveLength(1);
    const botMessage = botMessages[0];
    expect(botMessage.content).toBeDefined();
    expect(botMessage.content.length).toBeGreaterThan(0);
    // Bot response should reference the topic
    expect(botMessage.content.toLowerCase()).toContain('daily conversations');
  });

  it('should provide beginner vocabulary suggestions for level 1 users', async () => {
    // Create a new user with level 1
    const beginnerUserResult = await db.insert(usersTable)
      .values({
        email: 'beginner@example.com',
        password_hash: 'hashedpassword',
        username: 'beginneruser',
        current_level: 1
      })
      .returning()
      .execute();

    // Create conversation for beginner user
    const beginnerConversationResult = await db.insert(conversationsTable)
      .values({
        user_id: beginnerUserResult[0].id,
        topic_id: testTopicId,
        title: 'Beginner Conversation'
      })
      .returning()
      .execute();

    const input = {
      conversation_id: beginnerConversationResult[0].id,
      content: 'The food was bad today.'
    };

    await sendMessage(input);

    // Query bot message from database
    const botMessages = await db.select()
      .from(messagesTable)
      .where(and(
        eq(messagesTable.conversation_id, beginnerConversationResult[0].id),
        eq(messagesTable.sender_type, 'bot')
      ))
      .execute();

    expect(botMessages).toHaveLength(1);
    const botMessage = botMessages[0];
    expect(botMessage.vocabulary_suggestions).toContain('terrible');
  });

  it('should throw error for non-existent conversation', async () => {
    const input = {
      conversation_id: 99999, // Non-existent conversation ID
      content: 'This should fail'
    };

    await expect(sendMessage(input)).rejects.toThrow(/conversation.*not found/i);
  });

  it('should handle empty message content', async () => {
    const input = {
      conversation_id: testConversationId,
      content: ''
    };

    const result = await sendMessage(input);

    expect(result.content).toEqual('');
    expect(result.sender_type).toEqual('user');

    // Bot should still respond even to empty messages
    const botMessages = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.sender_type, 'bot'))
      .execute();

    expect(botMessages).toHaveLength(1);
  });

  it('should handle messages without grammar issues', async () => {
    const input = {
      conversation_id: testConversationId,
      content: 'Hello! This is a perfectly formatted message.'
    };

    await sendMessage(input);

    // Query bot message from database
    const botMessages = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.sender_type, 'bot'))
      .execute();

    expect(botMessages).toHaveLength(1);
    const botMessage = botMessages[0];
    expect(botMessage.grammar_corrections).toBeNull();
  });

  it('should create both user and bot messages in sequence', async () => {
    const input = {
      conversation_id: testConversationId,
      content: 'How are you today?'
    };

    await sendMessage(input);

    // Query all messages for the conversation
    const allMessages = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.conversation_id, testConversationId))
      .execute();

    expect(allMessages).toHaveLength(2);
    
    // Verify user message was created first
    const userMessage = allMessages.find(m => m.sender_type === 'user');
    const botMessage = allMessages.find(m => m.sender_type === 'bot');
    
    expect(userMessage).toBeDefined();
    expect(botMessage).toBeDefined();
    expect(userMessage!.content).toEqual('How are you today?');
    expect(botMessage!.content).toBeDefined();
  });
});