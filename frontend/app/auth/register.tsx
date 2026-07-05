import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { api } from '../../src/api/client';
import { useAuth } from '../../src/contexts/AuthContext';
import { StatusBar } from 'expo-status-bar';

export default function Register() {
  const [name, setName] = useState('');
  const [role, setRole] = useState<'farmer' | 'buyer' | null>(null);
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { phone } = useLocalSearchParams();
  const { login } = useAuth();

  const handleRegister = async () => {
    if (!name || !role) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs obligatoires');
      return;
    }

    setLoading(true);
    try {
      const response = await api.register({
        phone,
        name,
        role,
        location,
      });
      
      await login(response.token, response.user);
      router.replace('/(tabs)/marketplace');
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de créer le compte');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.emoji}>👤</Text>
        <Text style={styles.title}>Créer votre profil</Text>
        <Text style={styles.subtitle}>Quelques informations sur vous</Text>

        <View style={styles.form}>
          <Text style={styles.label}>Nom complet *</Text>
          <TextInput
            style={styles.input}
            placeholder="Jean Kouadio"
            placeholderTextColor="#999"
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>Vous êtes *</Text>
          <View style={styles.roleContainer}>
            <TouchableOpacity
              style={[
                styles.roleButton,
                role === 'farmer' && styles.roleButtonActive,
              ]}
              onPress={() => setRole('farmer')}
            >
              <Text style={styles.roleEmoji}>👨‍🌾</Text>
              <Text
                style={[
                  styles.roleText,
                  role === 'farmer' && styles.roleTextActive,
                ]}
              >
                Producteur
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.roleButton,
                role === 'buyer' && styles.roleButtonActive,
              ]}
              onPress={() => setRole('buyer')}
            >
              <Text style={styles.roleEmoji}>🛍️</Text>
              <Text
                style={[
                  styles.roleText,
                  role === 'buyer' && styles.roleTextActive,
                ]}
              >
                Acheteur
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Localisation</Text>
          <TextInput
            style={styles.input}
            placeholder="Abidjan, Cocody"
            placeholderTextColor="#999"
            value={location}
            onChangeText={setLocation}
          />
        </View>

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleRegister}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? 'Création...' : 'Créer mon compte'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A5E3C',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  emoji: {
    fontSize: 64,
    marginBottom: 24,
    textAlign: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#B8E6D0',
    marginBottom: 32,
    textAlign: 'center',
  },
  form: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 56,
    fontSize: 16,
    color: '#000',
    marginBottom: 16,
  },
  roleContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  roleButton: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  roleButtonActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFD700',
  },
  roleEmoji: {
    fontSize: 32,
    marginBottom: 8,
  },
  roleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  roleTextActive: {
    color: '#0A5E3C',
  },
  button: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#0A5E3C',
    fontSize: 18,
    fontWeight: '700',
  },
});
