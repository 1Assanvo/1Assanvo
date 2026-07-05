import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/api/client';
import { useAuth } from '../../src/contexts/AuthContext';

const STATUS_LABELS: any = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  paid: 'Payée',
  in_transit: 'En livraison',
  delivered: 'Livrée',
  completed: 'Terminée',
  cancelled: 'Annulée',
};

const STATUS_COLORS: any = {
  pending: '#FFA500',
  confirmed: '#2196F3',
  paid: '#9C27B0',
  in_transit: '#FF9800',
  delivered: '#4CAF50',
  completed: '#0A5E3C',
  cancelled: '#F44336',
};

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const data = await api.getMyOrders(user!._id);
      setOrders(data);
    } catch (error) {
      console.error('Failed to load orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = (order: any) => {
    const isFarmer = user?.role === 'farmer';
    const isBuyer = user?.role === 'buyer';

    let options: string[] = [];
    
    if (order.status === 'pending' && isFarmer) {
      options = ['confirmed', 'cancelled'];
    } else if (order.status === 'confirmed' && isBuyer) {
      options = ['paid'];
    } else if (order.status === 'paid' && isFarmer) {
      options = ['in_transit'];
    } else if (order.status === 'in_transit' && isFarmer) {
      options = ['delivered'];
    } else if (order.status === 'delivered' && isBuyer) {
      options = ['completed'];
    }

    if (options.length === 0) {
      Alert.alert('Info', 'Aucune action disponible pour cette commande');
      return;
    }

    Alert.alert(
      'Mettre à jour le statut',
      'Choisissez le nouveau statut',
      [
        ...options.map((status) => ({
          text: STATUS_LABELS[status],
          onPress: async () => {
            try {
              await api.updateOrderStatus(order._id, status, user!._id);
              Alert.alert('Succès', 'Statut mis à jour');
              loadOrders();
            } catch (error) {
              Alert.alert('Erreur', 'Impossible de mettre à jour le statut');
            }
          },
        })),
        { text: 'Annuler', style: 'cancel' },
      ]
    );
  };

  const renderOrder = ({ item }: any) => (
    <TouchableOpacity
      style={styles.orderCard}
      onPress={() => handleUpdateStatus(item)}
    >
      <View style={styles.orderHeader}>
        <View>
          <Text style={styles.orderProduct}>{item.product}</Text>
          <Text style={styles.orderDetail}>
            {item.quantity} {item.unit} x {item.price_per_unit} FCFA
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[item.status] }]}>
          <Text style={styles.statusText}>{STATUS_LABELS[item.status]}</Text>
        </View>
      </View>

      <View style={styles.orderBody}>
        {user?.role === 'farmer' ? (
          <Text style={styles.orderParty}>🛍️ Acheteur: {item.buyer_name}</Text>
        ) : (
          <Text style={styles.orderParty}>👨‍🌾 Producteur: {item.farmer_name}</Text>
        )}
        <Text style={styles.orderAddress}>📍 {item.delivery_address}</Text>
      </View>

      <View style={styles.orderFooter}>
        <Text style={styles.orderTotal}>{item.total} FCFA</Text>
        <Text style={styles.orderDate}>
          {new Date(item.created_at).toLocaleDateString('fr-FR')}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Mes Commandes</Text>
        <Text style={styles.subtitle}>{orders.length} commande(s)</Text>
      </View>

      <FlatList
        data={orders}
        renderItem={renderOrder}
        keyExtractor={(item: any) => item._id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadOrders} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>📦</Text>
            <Text style={styles.emptyTitle}>Aucune commande</Text>
            <Text style={styles.emptySubtitle}>
              {user?.role === 'buyer'
                ? 'Commencez à acheter sur le marché'
                : 'Les commandes apparaîtront ici'}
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
  list: {
    padding: 16,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderProduct: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  orderDetail: {
    fontSize: 14,
    color: '#666',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  orderBody: {
    marginBottom: 12,
  },
  orderParty: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  orderAddress: {
    fontSize: 14,
    color: '#666',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  orderTotal: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0A5E3C',
  },
  orderDate: {
    fontSize: 12,
    color: '#999',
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
