
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import aesjs from "aes-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    "Missing Supabase settings. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to mobile/.env, then restart with npx expo start -c"
  );
}

const STORAGE_KEY = "taskza-supabase-session-key";
const SESSION_KEY = "taskza-supabase-session";

const secureStorage = {
  async getItem(key: string) {
    const value = await SecureStore.getItemAsync(key);
    if (!value) return null;

    try {
      const encryptionKey = await SecureStore.getItemAsync(STORAGE_KEY);
      if (!encryptionKey) return null;

      const encrypted = Uint8Array.from(
        atob(value),
        (character) => character.charCodeAt(0)
      );

      const keyBytes = aesjs.utils.hex.toBytes(encryptionKey);
      const aesCtr = new aesjs.ModeOfOperation.ctr(
        keyBytes,
        new aesjs.Counter(5)
      );

      return aesjs.utils.utf8.fromBytes(aesCtr.decrypt(encrypted));
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string) {
    let encryptionKey = await SecureStore.getItemAsync(STORAGE_KEY);

    if (!encryptionKey) {
      encryptionKey = Array.from(
        await Crypto.getRandomBytesAsync(32)
      )
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");

      await SecureStore.setItemAsync(STORAGE_KEY, encryptionKey);
    }

    const keyBytes = aesjs.utils.hex.toBytes(encryptionKey);
    const aesCtr = new aesjs.ModeOfOperation.ctr(
      keyBytes,
      new aesjs.Counter(5)
    );

    const encrypted = aesCtr.encrypt(aesjs.utils.utf8.toBytes(value));

    const encoded = btoa(
      Array.from(encrypted)
        .map((byte) => String.fromCharCode(byte))
        .join("")
    );

    await SecureStore.setItemAsync(key, encoded);
  },

  async removeItem(key: string) {
    await SecureStore.deleteItemAsync(key);
  },
};

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  {
    auth: {
      storage: secureStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
