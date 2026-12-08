import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';

export default function LoginScreen() {
  const router = useRouter();
  const { login, register, resetPassword } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email || !password) {
      Alert.alert('Required', 'Please enter email and password.');
      return;
    }

    setIsLoading(true);
    try {
      if (isRegister) {
        await register(email, password, name || 'Mobile User');
      } else {
        await login(email, password);
      }
      router.replace('/(tabs)');
    } catch (err: any) {
      Alert.alert('Authentication Error', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      Alert.alert('Email Required', 'Enter your email address first.');
      return;
    }
    try {
      await resetPassword(email.trim());
      Alert.alert('Password Reset', 'If an account exists for this address, a reset email has been sent.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not send a password reset email.';
      Alert.alert('Password Reset Failed', message);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.logoBox}>
          <Ionicons name="cloud" size={32} color="#FFFFFF" />
        </View>
        <Text style={styles.brandTitle}>CloudMind AI</Text>
        <Text style={styles.brandSub}>
          {isRegister ? 'Create an Android Cloud Vault' : 'Sign in to your intelligent cloud'}
        </Text>

        {isRegister && (
          <TextInput
            style={[styles.input, { color: '#0F172A' }]}
            placeholder="Full Name"
            placeholderTextColor="#64748B"
            value={name}
            onChangeText={setName}
            cursorColor="#2563EB"
            selectionColor="#93C5FD"
            keyboardAppearance="light"
          />
        )}

        <TextInput
          style={[styles.input, { color: '#0F172A' }]}
          placeholder="Email address"
          placeholderTextColor="#64748B"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          cursorColor="#2563EB"
          selectionColor="#93C5FD"
          keyboardAppearance="light"
        />

        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.passwordInput, { color: '#0F172A' }]}
            placeholder="Password"
            placeholderTextColor="#64748B"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            cursorColor="#2563EB"
            selectionColor="#93C5FD"
            keyboardAppearance="light"
          />
          <TouchableOpacity
            style={styles.passwordToggle}
            onPress={() => setShowPassword(visible => !visible)}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            accessibilityState={{ selected: showPassword }}
          >
            <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#64748B" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.btnPrimary}
          onPress={handleSubmit}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.btnText}>
              {isRegister ? 'Create Account' : 'Sign In'}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.toggleBtn}
          onPress={() => setIsRegister(!isRegister)}
        >
          <Text style={styles.toggleText}>
            {isRegister ? 'Already have an account? Sign In' : "Don't have an account? Register"}
          </Text>
        </TouchableOpacity>
        {!isRegister && (
          <TouchableOpacity style={styles.toggleBtn} onPress={() => void handlePasswordReset()}>
            <Text style={styles.toggleText}>Forgot password?</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9', justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  logoBox: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandTitle: { fontSize: 22, fontWeight: 'bold', color: '#0F172A' },
  brandSub: { fontSize: 12, color: '#64748B', marginTop: 4, marginBottom: 20, textAlign: 'center' },
  input: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14,
    fontWeight: '500',
    color: '#0F172A',
    marginBottom: 12,
  },
  passwordContainer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    height: 48,
    marginBottom: 12,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: '500',
    color: '#0F172A',
  },
  passwordToggle: {
    height: '100%',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {
    width: '100%',
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' },
  toggleBtn: { marginTop: 16 },
  toggleText: { fontSize: 12, color: '#2563EB', fontWeight: '600' },
});
