import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginUserInput } from '../schema';
import { loginUser } from '../handlers/login_user';
import { eq } from 'drizzle-orm';

// Test user data
const testUserData = {
  email: 'test@example.com',
  password_hash: 'testpassword123', // In production, this would be a bcrypt hash
  username: 'testuser',
  current_level: 2
};

const loginInput: LoginUserInput = {
  email: 'test@example.com',
  password: 'testpassword123'
};

describe('loginUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should login user with valid credentials', async () => {
    // Create test user first
    await db.insert(usersTable)
      .values(testUserData)
      .execute();

    const result = await loginUser(loginInput);

    // Verify user data is returned correctly
    expect(result.user.email).toEqual('test@example.com');
    expect(result.user.username).toEqual('testuser');
    expect(result.user.current_level).toEqual(2);
    expect(result.user.id).toBeDefined();
    expect(result.user.created_at).toBeInstanceOf(Date);
    expect(result.user.updated_at).toBeInstanceOf(Date);

    // Verify password hash is empty (not exposed)
    expect(result.user.password_hash).toEqual('');

    // Verify token is provided
    expect(result.token).toBeDefined();
    expect(typeof result.token).toBe('string');
  });

  it('should throw error for non-existent email', async () => {
    const invalidInput: LoginUserInput = {
      email: 'nonexistent@example.com',
      password: 'anypassword'
    };

    await expect(loginUser(invalidInput)).rejects.toThrow(/invalid email or password/i);
  });

  it('should throw error for incorrect password', async () => {
    // Create test user first
    await db.insert(usersTable)
      .values(testUserData)
      .execute();

    const invalidInput: LoginUserInput = {
      email: 'test@example.com',
      password: 'wrongpassword'
    };

    await expect(loginUser(invalidInput)).rejects.toThrow(/invalid email or password/i);
  });

  it('should verify user exists in database after login', async () => {
    // Create test user first
    const insertResult = await db.insert(usersTable)
      .values(testUserData)
      .returning()
      .execute();

    const result = await loginUser(loginInput);

    // Query database to verify user exists
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.user.id))
      .execute();

    expect(users).toHaveLength(1);
    expect(users[0].email).toEqual('test@example.com');
    expect(users[0].username).toEqual('testuser');
    expect(users[0].current_level).toEqual(2);
    expect(users[0].password_hash).toEqual('testpassword123');
  });

  it('should handle user with default level', async () => {
    // Create user with default level
    const defaultLevelUser = {
      email: 'defaultuser@example.com',
      password_hash: 'password123',
      username: 'defaultuser'
      // current_level will use default value of 1
    };

    await db.insert(usersTable)
      .values(defaultLevelUser)
      .execute();

    const result = await loginUser({
      email: 'defaultuser@example.com',
      password: 'password123'
    });

    expect(result.user.current_level).toEqual(1);
    expect(result.user.email).toEqual('defaultuser@example.com');
    expect(result.user.username).toEqual('defaultuser');
  });

  it('should handle users with different levels', async () => {
    // Create users with different levels
    const users = [
      {
        email: 'level1@example.com',
        password_hash: 'pass1',
        username: 'user1',
        current_level: 1
      },
      {
        email: 'level2@example.com',
        password_hash: 'pass2',
        username: 'user2',
        current_level: 2
      },
      {
        email: 'level3@example.com',
        password_hash: 'pass3',
        username: 'user3',
        current_level: 3
      }
    ];

    // Insert all users
    for (const user of users) {
      await db.insert(usersTable)
        .values(user)
        .execute();
    }

    // Test login for each user
    const level1Result = await loginUser({
      email: 'level1@example.com',
      password: 'pass1'
    });
    expect(level1Result.user.current_level).toEqual(1);

    const level2Result = await loginUser({
      email: 'level2@example.com',
      password: 'pass2'
    });
    expect(level2Result.user.current_level).toEqual(2);

    const level3Result = await loginUser({
      email: 'level3@example.com',
      password: 'pass3'
    });
    expect(level3Result.user.current_level).toEqual(3);
  });
});