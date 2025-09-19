import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type RegisterUserInput } from '../schema';
import { registerUser } from '../handlers/register_user';
import { eq } from 'drizzle-orm';

// Test input
const testInput: RegisterUserInput = {
  email: 'test@example.com',
  password: 'password123',
  username: 'testuser'
};

describe('registerUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should register a new user successfully', async () => {
    const result = await registerUser(testInput);

    // Validate response structure
    expect(result.user).toBeDefined();
    expect(result.token).toBeDefined();

    // Validate user fields
    expect(result.user.email).toEqual('test@example.com');
    expect(result.user.username).toEqual('testuser');
    expect(result.user.current_level).toEqual(1);
    expect(result.user.id).toBeDefined();
    expect(result.user.created_at).toBeInstanceOf(Date);
    expect(result.user.updated_at).toBeInstanceOf(Date);
    expect(result.user.password_hash).toBeDefined();

    // Validate token
    expect(result.token).toBeDefined();
    expect(typeof result.token).toBe('string');
    expect(result.token!.length).toBeGreaterThan(0);
  });

  it('should save user to database correctly', async () => {
    const result = await registerUser(testInput);

    // Query database to verify user was saved
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.user.id))
      .execute();

    expect(users).toHaveLength(1);
    const savedUser = users[0];

    expect(savedUser.email).toEqual('test@example.com');
    expect(savedUser.username).toEqual('testuser');
    expect(savedUser.current_level).toEqual(1);
    expect(savedUser.password_hash).toEqual('hashed_password123');
    expect(savedUser.created_at).toBeInstanceOf(Date);
    expect(savedUser.updated_at).toBeInstanceOf(Date);
  });

  it('should reject registration with duplicate email', async () => {
    // Register first user
    await registerUser(testInput);

    // Attempt to register with same email
    const duplicateInput: RegisterUserInput = {
      email: 'test@example.com',
      password: 'different123',
      username: 'differentuser'
    };

    await expect(registerUser(duplicateInput)).rejects.toThrow(/email is already registered/i);
  });

  it('should set default level to 1 for new users', async () => {
    const result = await registerUser(testInput);

    expect(result.user.current_level).toEqual(1);

    // Verify in database
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.user.id))
      .execute();

    expect(users[0].current_level).toEqual(1);
  });

  it('should hash the password', async () => {
    const result = await registerUser(testInput);

    // Verify password is hashed (not plain text)
    expect(result.user.password_hash).not.toEqual(testInput.password);
    expect(result.user.password_hash).toEqual('hashed_password123');

    // Verify in database
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.user.id))
      .execute();

    expect(users[0].password_hash).toEqual('hashed_password123');
  });

  it('should handle different usernames with same format', async () => {
    // Register first user
    const result1 = await registerUser(testInput);

    // Register second user with different email/username
    const secondInput: RegisterUserInput = {
      email: 'test2@example.com',
      password: 'password456',
      username: 'testuser2'
    };
    
    const result2 = await registerUser(secondInput);

    // Both should be successful with different IDs
    expect(result1.user.id).not.toEqual(result2.user.id);
    expect(result1.user.email).toEqual('test@example.com');
    expect(result2.user.email).toEqual('test2@example.com');
    expect(result1.user.username).toEqual('testuser');
    expect(result2.user.username).toEqual('testuser2');

    // Verify both exist in database
    const allUsers = await db.select().from(usersTable).execute();
    expect(allUsers).toHaveLength(2);
  });

  it('should create timestamps correctly', async () => {
    const beforeRegistration = new Date();
    const result = await registerUser(testInput);
    const afterRegistration = new Date();

    // Check that timestamps are within reasonable range
    expect(result.user.created_at).toBeInstanceOf(Date);
    expect(result.user.updated_at).toBeInstanceOf(Date);
    expect(result.user.created_at.getTime()).toBeGreaterThanOrEqual(beforeRegistration.getTime());
    expect(result.user.created_at.getTime()).toBeLessThanOrEqual(afterRegistration.getTime());
    expect(result.user.updated_at.getTime()).toBeGreaterThanOrEqual(beforeRegistration.getTime());
    expect(result.user.updated_at.getTime()).toBeLessThanOrEqual(afterRegistration.getTime());
  });
});