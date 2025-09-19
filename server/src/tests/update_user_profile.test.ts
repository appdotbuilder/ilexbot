import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type UpdateUserProfileInput } from '../schema';
import { updateUserProfile } from '../handlers/update_user_profile';
import { eq } from 'drizzle-orm';

describe('updateUserProfile', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  const createTestUser = async (overrides = {}) => {
    const result = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        username: 'testuser',
        current_level: 1,
        ...overrides
      })
      .returning()
      .execute();
    return result[0];
  };

  it('should update username only', async () => {
    const user = await createTestUser();
    
    const input: UpdateUserProfileInput = {
      user_id: user.id,
      username: 'newusername'
    };

    const result = await updateUserProfile(input);

    expect(result.id).toEqual(user.id);
    expect(result.username).toEqual('newusername');
    expect(result.current_level).toEqual(1); // Unchanged
    expect(result.email).toEqual('test@example.com'); // Unchanged
    expect(result.password_hash).toEqual(''); // Never returned
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at > user.updated_at).toBe(true);
  });

  it('should update current_level only', async () => {
    const user = await createTestUser({ current_level: 1 });
    
    const input: UpdateUserProfileInput = {
      user_id: user.id,
      current_level: 3
    };

    const result = await updateUserProfile(input);

    expect(result.id).toEqual(user.id);
    expect(result.current_level).toEqual(3);
    expect(result.username).toEqual('testuser'); // Unchanged
    expect(result.email).toEqual('test@example.com'); // Unchanged
    expect(result.password_hash).toEqual(''); // Never returned
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at > user.updated_at).toBe(true);
  });

  it('should update both username and current_level', async () => {
    const user = await createTestUser();
    
    const input: UpdateUserProfileInput = {
      user_id: user.id,
      username: 'updateduser',
      current_level: 2
    };

    const result = await updateUserProfile(input);

    expect(result.id).toEqual(user.id);
    expect(result.username).toEqual('updateduser');
    expect(result.current_level).toEqual(2);
    expect(result.email).toEqual('test@example.com'); // Unchanged
    expect(result.password_hash).toEqual(''); // Never returned
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at > user.updated_at).toBe(true);
  });

  it('should save changes to database', async () => {
    const user = await createTestUser();
    
    const input: UpdateUserProfileInput = {
      user_id: user.id,
      username: 'dbtest',
      current_level: 3
    };

    await updateUserProfile(input);

    // Verify changes persisted to database
    const updatedUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .execute();

    expect(updatedUser).toHaveLength(1);
    expect(updatedUser[0].username).toEqual('dbtest');
    expect(updatedUser[0].current_level).toEqual(3);
    expect(updatedUser[0].email).toEqual('test@example.com'); // Unchanged
    expect(updatedUser[0].updated_at).toBeInstanceOf(Date);
    expect(updatedUser[0].updated_at > user.updated_at).toBe(true);
  });

  it('should throw error for non-existent user', async () => {
    const input: UpdateUserProfileInput = {
      user_id: 99999,
      username: 'nonexistent'
    };

    expect(async () => {
      await updateUserProfile(input);
    }).toThrow(/User with ID 99999 not found/);
  });

  it('should throw error for duplicate username', async () => {
    // Create two users
    const user1 = await createTestUser({ username: 'user1' });
    const user2 = await createTestUser({ username: 'user2', email: 'user2@example.com' });

    // Try to update user2's username to user1's username
    const input: UpdateUserProfileInput = {
      user_id: user2.id,
      username: 'user1' // This should conflict
    };

    expect(async () => {
      await updateUserProfile(input);
    }).toThrow(/Username 'user1' is already taken/);
  });

  it('should allow user to keep their existing username', async () => {
    const user = await createTestUser({ username: 'sameuser' });
    
    const input: UpdateUserProfileInput = {
      user_id: user.id,
      username: 'sameuser', // Same username
      current_level: 2
    };

    const result = await updateUserProfile(input);

    expect(result.username).toEqual('sameuser');
    expect(result.current_level).toEqual(2);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should handle empty update (no changes)', async () => {
    const user = await createTestUser();
    const originalUpdatedAt = user.updated_at;
    
    const input: UpdateUserProfileInput = {
      user_id: user.id
      // No username or current_level provided
    };

    const result = await updateUserProfile(input);

    expect(result.id).toEqual(user.id);
    expect(result.username).toEqual('testuser'); // Unchanged
    expect(result.current_level).toEqual(1); // Unchanged
    expect(result.email).toEqual('test@example.com'); // Unchanged
    expect(result.password_hash).toEqual(''); // Never returned
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at > originalUpdatedAt).toBe(true); // Should still update timestamp
  });

  it('should handle level boundary values correctly', async () => {
    const user = await createTestUser({ current_level: 2 });
    
    // Test level 1 (minimum)
    const input1: UpdateUserProfileInput = {
      user_id: user.id,
      current_level: 1
    };
    
    const result1 = await updateUserProfile(input1);
    expect(result1.current_level).toEqual(1);

    // Test level 3 (maximum)
    const input3: UpdateUserProfileInput = {
      user_id: user.id,
      current_level: 3
    };
    
    const result3 = await updateUserProfile(input3);
    expect(result3.current_level).toEqual(3);
  });
});