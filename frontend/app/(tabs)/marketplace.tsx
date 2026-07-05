import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Image,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/api/client';
import { useAuth } from '../../src/contexts/AuthContext';
import { useRouter } from 'expo-router';

export default function Marketplace() {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    loadOffers();
  }, []);

  const loadOffers = async () => {
    setLoading(true);
    try {
      const data = await api.getOffers({ status: 'active' });
      setOffers(data);
    } catch (error) {
      console.error('Failed to load offers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleOrderNow = async (offer: any) => {
    if (user?.role !== 'buyer') {
      Alert.alert('Info', 'Seuls les acheteurs peuvent passer des commandes');
      return;
    }

    Alert.prompt(
      'Quantité',
      `Combien de ${offer.unit} voulez-vous commander ?\nDisponible: ${offer.quantity} ${offer.unit}`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Commander',
          onPress: async (quantity) => {
            if (!quantity || parseFloat(quantity) <= 0) return;
            
            Alert.prompt(
              'Adresse de livraison',
              'Où souhaitez-vous recevoir la commande ?',
              [
                { text: 'Annuler', style: 'cancel' },
                {
                  text: 'Confirmer',
                  onPress: async (address) => {
                    if (!address) return;
                    
                    try {
                      await api.createOrder(
                        {
                          offer_id: offer._id,
                          quantity: parseFloat(quantity),
                          delivery_address: address,
                        },
                        user._id
                      );
                      Alert.alert('Succès', 'Commande créée avec succès!');
                      loadOffers();
                    } catch (error) {
                      Alert.alert('Erreur', 'Impossible de créer la commande');
                    }
                  },
                },
              ],
              'plain-text'
            );
          },
        },
      ],
      'plain-text'
    );
  };

  const renderOffer = ({ item }: any) => (
    <View style={styles.offerCard}>
      {item.photos && item.photos.length > 0 && (
        <Image
          source={{ uri: item.photos[0] }}
          style={styles.offerImage}
        />
      )}
      <View style={styles.offerContent}>
        <Text style={styles.offerProduct}>{item.product}</Text>
        <Text style={styles.offerFarmer}>👨‍🌾 {item.farmer_name}</Text>
        <Text style={styles.offerLocation}>
          📍 {item.location?.address || 'Non spécifié'}
        </Text>
        <View style={styles.offerFooter}>
          <View>
            <Text style={styles.offerPrice}>{item.price_per_unit} FCFA</Text>
            <Text style={styles.offerUnit}>par {item.unit}</Text>
          </View>
          <View>
            <Text style={styles.offerQuantity}>{item.quantity} {item.unit}</Text>
            <Text style={styles.offerAvailable}>disponibles</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.orderButton}
          onPress={() => handleOrderNow(item)}
        >
          <Text style={styles.orderButtonText}>Commander</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const filteredOffers = offers.filter((offer: any) =>
    offer.product.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Marché Agricole</Text>
        <Text style={styles.subtitle}>{offers.length} offres disponibles</Text>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher un produit..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={filteredOffers}
        renderItem={renderOffer}
        keyExtractor={(item: any) => item._id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadOffers} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>🌾</Text>
            <Text style={styles.emptyTitle}>Aucune offre disponible</Text>
            <Text style={styles.emptySubtitle}>
              {user?.role === 'farmer'
                ? 'Publiez votre première offre !'
                : 'Revenez bientôt'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    padding: 16,
    backgroundColor: '#FFFFFF',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    margin: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 48,
    fontSize: 16,
    color: '#000',
  },
  list: {
    padding: 16,
    paddingTop: 0,
  },
  offerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  offerImage: {
    width: '100%',
    height: 200,
    backgroundColor: '#E0E0E0',
  },
  offerContent: {
    padding: 16,
  },
  offerProduct: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
  },
  offerFarmer: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  offerLocation: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  offerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  offerPrice: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0A5E3C',
  },
  offerUnit: {
    fontSize: 12,
    color: '#666',
  },
  offerQuantity: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    textAlign: 'right',
  },
  offerAvailable: {
    fontSize: 12,
    color: '#666',
    textAlign: 'right',
  },
  orderButton: {
    backgroundColor: '#0A5E3C',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  orderButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#666',
  },
});
