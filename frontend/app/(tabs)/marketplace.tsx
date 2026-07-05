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
  ScrollView,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/api/client';
import { useAuth } from '../../src/contexts/AuthContext';
import { useRouter } from 'expo-router';

const SORT_OPTIONS = [
  { id: 'date', label: 'Plus récentes', icon: 'time' },
  { id: 'price_low', label: 'Prix croissant', icon: 'trending-up' },
  { id: 'price_high', label: 'Prix décroissant', icon: 'trending-down' },
  { id: 'quantity', label: 'Quantité', icon: 'cube' },
];

export default function Marketplace() {
  const [offers, setOffers] = useState([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [location, setLocation] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    loadCategories();
    loadOffers();
  }, []);

  useEffect(() => {
    loadOffers();
  }, [selectedCategory, sortBy]);

  const loadCategories = async () => {
    try {
      const data = await api.getCategories();
      setCategories(data);
    } catch (error) {
      console.error('Failed to load categories:', error);
    }
  };

  const loadOffers = async () => {
    setLoading(true);
    try {
      const filters: any = { status: 'active', sort_by: sortBy };
      if (selectedCategory) filters.category = selectedCategory;
      if (minPrice) filters.min_price = minPrice;
      if (maxPrice) filters.max_price = maxPrice;
      if (location) filters.location = location;

      const data = await api.getOffers(filters);
      setOffers(data);
    } catch (error) {
      console.error('Failed to load offers:', error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    setShowFilters(false);
    loadOffers();
  };

  const clearFilters = () => {
    setMinPrice('');
    setMaxPrice('');
    setLocation('');
    setSelectedCategory(null);
    setSortBy('date');
    setShowFilters(false);
    setTimeout(loadOffers, 100);
  };

  const activeFiltersCount = [
    selectedCategory,
    minPrice,
    maxPrice,
    location,
    sortBy !== 'date' ? sortBy : null,
  ].filter(Boolean).length;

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

  const renderOffer = ({ item }: any) => {
    const categoryInfo = categories.find((c: any) => c.id === item.category);
    return (
      <View style={styles.offerCard}>
        {item.photos && item.photos.length > 0 && (
          <Image source={{ uri: item.photos[0] }} style={styles.offerImage} />
        )}
        {categoryInfo && (
          <View style={styles.categoryTag}>
            <Text style={styles.categoryTagText}>
              {categoryInfo.icon} {categoryInfo.name}
            </Text>
          </View>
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
  };

  const filteredOffers = offers.filter((offer: any) =>
    offer.product.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Marché Agricole</Text>
        <Text style={styles.subtitle}>{filteredOffers.length} offres disponibles</Text>
      </View>

      <View style={styles.searchRow}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher un produit..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <TouchableOpacity
          style={styles.filterButton}
          onPress={() => setShowFilters(true)}
        >
          <Ionicons name="options" size={22} color="#006400" />
          {activeFiltersCount > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFiltersCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Category chips */}
      <View style={styles.categoryRowContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryRow}
        >
          <TouchableOpacity
            style={[
              styles.categoryChip,
              !selectedCategory && styles.categoryChipActive,
            ]}
            onPress={() => setSelectedCategory(null)}
          >
            <Text
              style={[
                styles.categoryChipText,
                !selectedCategory && styles.categoryChipTextActive,
              ]}
            >
              Tout
            </Text>
          </TouchableOpacity>
          {categories.map((cat: any) => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.categoryChip,
                selectedCategory === cat.id && styles.categoryChipActive,
              ]}
              onPress={() => setSelectedCategory(cat.id)}
            >
              <Text
                style={[
                  styles.categoryChipText,
                  selectedCategory === cat.id && styles.categoryChipTextActive,
                ]}
              >
                {cat.icon} {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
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
            <Text style={styles.emptyTitle}>Aucune offre trouvée</Text>
            <Text style={styles.emptySubtitle}>
              Essayez de modifier vos filtres
            </Text>
          </View>
        }
      />

      {/* Advanced Filters Modal */}
      <Modal
        visible={showFilters}
        animationType="slide"
        transparent
        onRequestClose={() => setShowFilters(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.filterModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filtres avancés</Text>
              <TouchableOpacity onPress={() => setShowFilters(false)}>
                <Ionicons name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            <ScrollView>
              <Text style={styles.filterLabel}>Trier par</Text>
              <View style={styles.sortGrid}>
                {SORT_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.sortOption,
                      sortBy === opt.id && styles.sortOptionActive,
                    ]}
                    onPress={() => setSortBy(opt.id)}
                  >
                    <Ionicons
                      name={opt.icon as any}
                      size={20}
                      color={sortBy === opt.id ? '#FFFFFF' : '#006400'}
                    />
                    <Text
                      style={[
                        styles.sortOptionText,
                        sortBy === opt.id && styles.sortOptionTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterLabel}>Prix (FCFA)</Text>
              <View style={styles.priceRow}>
                <TextInput
                  style={[styles.filterInput, { flex: 1, marginRight: 8 }]}
                  placeholder="Min"
                  value={minPrice}
                  onChangeText={setMinPrice}
                  keyboardType="numeric"
                />
                <TextInput
                  style={[styles.filterInput, { flex: 1, marginLeft: 8 }]}
                  placeholder="Max"
                  value={maxPrice}
                  onChangeText={setMaxPrice}
                  keyboardType="numeric"
                />
              </View>

              <Text style={styles.filterLabel}>Localisation</Text>
              <TextInput
                style={styles.filterInput}
                placeholder="Ex: Abidjan, Bouaké..."
                value={location}
                onChangeText={setLocation}
              />
            </ScrollView>

            <View style={styles.filterActions}>
              <TouchableOpacity style={styles.clearButton} onPress={clearFilters}>
                <Text style={styles.clearButtonText}>Effacer</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.applyButton} onPress={applyFilters}>
                <Text style={styles.applyButtonText}>Appliquer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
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
  filterButton: {
    width: 48,
    height: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#006400',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  filterBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  categoryRowContainer: {
    paddingVertical: 12,
    height: 56,
  },
  categoryRow: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  categoryChip: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    justifyContent: 'center',
    flexShrink: 0,
  },
  categoryChipActive: {
    backgroundColor: '#006400',
    borderColor: '#006400',
  },
  categoryChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  categoryChipTextActive: {
    color: '#FFFFFF',
  },
  list: {
    padding: 16,
    paddingTop: 8,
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
    position: 'relative',
  },
  offerImage: {
    width: '100%',
    height: 200,
    backgroundColor: '#E0E0E0',
  },
  categoryTag: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  categoryTagText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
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
    color: '#006400',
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
    backgroundColor: '#006400',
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  filterModal: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#000',
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
    marginTop: 8,
  },
  sortGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  sortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#F9F9F9',
  },
  sortOptionActive: {
    backgroundColor: '#006400',
    borderColor: '#006400',
  },
  sortOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#006400',
  },
  sortOptionTextActive: {
    color: '#FFFFFF',
  },
  priceRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  filterInput: {
    backgroundColor: '#F9F9F9',
    borderRadius: 8,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 16,
    color: '#000',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  filterActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  clearButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#006400',
    alignItems: 'center',
  },
  clearButtonText: {
    color: '#006400',
    fontSize: 16,
    fontWeight: '700',
  },
  applyButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#006400',
    alignItems: 'center',
  },
  applyButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
