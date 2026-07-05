import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  Alert,
  Dimensions,
  Modal,
  FlatList,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api, getWebSocketUrl } from '../../src/api/client';
import { useAuth } from '../../src/contexts/AuthContext';
import Svg, { Path, Circle, Line } from 'react-native-svg';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const STATUS_COLORS: any = {
  pending: '#FF9500',
  confirmed: '#007AFF',
  paid: '#5856D6',
  in_transit: '#FF9500',
  delivered: '#34C759',
  completed: '#006400',
  cancelled: '#FF3B30',
};

const STATUS_LABELS: any = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  paid: 'Payée',
  in_transit: 'En livraison',
  delivered: 'Livrée',
  completed: 'Terminée',
  cancelled: 'Annulée',
};

export default function AdminDashboard() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<any>(null);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [activityFeed, setActivityFeed] = useState<any[]>([]);
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeSection, setActiveSection] = useState<'dashboard' | 'orders' | 'users' | 'activity'>('dashboard');
  const [dateRange, setDateRange] = useState<number>(7);
  const [wsConnected, setWsConnected] = useState(false);
  const [newNotifPulse, setNewNotifPulse] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<any>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Determine admin role
  const adminRole = user?.admin_role || 'operator';
  const isSuperAdmin = adminRole === 'super_admin';

  useEffect(() => {
    loadData();
    loadNotifications();
    connectWebSocket();
    return () => {
      disconnectWebSocket();
    };
  }, []);

  useEffect(() => {
    // Reload dashboard when date range changes
    if (dashboard) {
      loadDashboardOnly();
    }
  }, [dateRange]);

  const connectWebSocket = () => {
    try {
      const wsUrl = getWebSocketUrl();
      if (!wsUrl) return;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[WS] Connected');
        setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('[WS] Message:', data.event);

          if (data.event === 'new_notification') {
            // Add new notification to the list
            setNotifications((prev) => [data.notification, ...prev]);
            setUnreadCount((prev) => prev + 1);
            triggerPulse();
          } else if (data.event === 'connected') {
            setWsConnected(true);
          }
        } catch (err) {
          console.warn('[WS] Parse error:', err);
        }
      };

      ws.onerror = (error) => {
        console.warn('[WS] Error:', error);
      };

      ws.onclose = () => {
        console.log('[WS] Disconnected, reconnecting in 3s...');
        setWsConnected(false);
        // Auto-reconnect after 3 seconds
        reconnectTimeoutRef.current = setTimeout(connectWebSocket, 3000);
      };
    } catch (error) {
      console.error('[WS] Connect failed:', error);
    }
  };

  const disconnectWebSocket = () => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  };

  const triggerPulse = () => {
    setNewNotifPulse(true);
    Animated.sequence([
      Animated.timing(pulseAnim, {
        toValue: 1.3,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => setNewNotifPulse(false));
  };

  const loadDashboardOnly = async () => {
    try {
      const dashData = await api.getDashboard(dateRange);
      setDashboard(dashData);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [dashData, ordersData, activityData, pendingData] = await Promise.all([
        api.getDashboard(dateRange),
        api.getRecentOrders(10),
        api.getActivityFeed(20),
        api.getPendingUsers(),
      ]);
      setDashboard(dashData);
      setRecentOrders(ordersData);
      setActivityFeed(activityData);
      setPendingUsers(pendingData);
    } catch (error) {
      console.error('Failed to load admin data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadNotifications = async () => {
    try {
      const data = await api.getNotifications(false, 50);
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch (error) {
      console.error('Failed to load notifications:', error);
    }
  };

  const handleMarkRead = async (notifId: string) => {
    try {
      await api.markNotificationRead(notifId);
      loadNotifications();
    } catch (error) {
      console.error(error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      loadNotifications();
    } catch (error) {
      console.error(error);
    }
  };

  const handleVerifyUser = async (userId: string, verified: boolean) => {
    if (!isSuperAdmin) {
      Alert.alert(
        'Accès refusé',
        'Seul un Super Admin peut vérifier les utilisateurs. Contactez votre administrateur.'
      );
      return;
    }
    try {
      await api.verifyUser(userId, verified, user!._id);
      Alert.alert('Succès', verified ? 'Utilisateur vérifié' : 'Utilisateur rejeté');
      loadData();
    } catch (error: any) {
      Alert.alert('Erreur', error?.message || 'Impossible de vérifier l\'utilisateur');
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-FR').format(amount);
  };

  const getTimeAgo = (timestamp: string) => {
    const diff = Date.now() - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'À l\'instant';
    if (minutes < 60) return `Il y a ${minutes}min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Il y a ${hours}h`;
    return `Il y a ${Math.floor(hours / 24)}j`;
  };

  // GMV Chart Component
  const GmvChart = () => {
    const dataPoints = dashboard?.gmv_period || dashboard?.gmv_7days || [];
    if (dataPoints.length === 0) return null;

    const chartWidth = SCREEN_WIDTH - 64;
    const chartHeight = 160;
    const padding = 20;
    const maxGmv = Math.max(...dataPoints.map((d: any) => d.gmv), 1);

    const points = dataPoints.map((point: any, index: number) => {
      const x = padding + (index * (chartWidth - padding * 2)) / Math.max(dataPoints.length - 1, 1);
      const y = chartHeight - padding - ((point.gmv / maxGmv) * (chartHeight - padding * 2));
      return { x, y, ...point };
    });

    // Create smooth path
    const pathData = points.reduce((acc: string, point: any, i: number) => {
      if (i === 0) return `M ${point.x} ${point.y}`;
      const prev = points[i - 1];
      const cpx1 = prev.x + (point.x - prev.x) / 2;
      const cpx2 = prev.x + (point.x - prev.x) / 2;
      return `${acc} C ${cpx1} ${prev.y}, ${cpx2} ${point.y}, ${point.x} ${point.y}`;
    }, '');

    // Fill path
    const fillPath = `${pathData} L ${points[points.length - 1].x} ${chartHeight - padding} L ${points[0].x} ${chartHeight - padding} Z`;

    // Determine label frequency (show every Nth label for longer periods)
    const labelSkip = Math.max(1, Math.floor(points.length / 7));

    return (
      <View style={styles.chartContainer}>
        <Svg width={chartWidth} height={chartHeight}>
          {/* Grid lines */}
          {[0, 1, 2, 3].map((i) => (
            <Line
              key={i}
              x1={padding}
              y1={padding + (i * (chartHeight - padding * 2)) / 3}
              x2={chartWidth - padding}
              y2={padding + (i * (chartHeight - padding * 2)) / 3}
              stroke="#E0E0E0"
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          ))}

          {/* Fill area */}
          <Path d={fillPath} fill="rgba(0, 100, 0, 0.1)" />

          {/* Line */}
          <Path d={pathData} stroke="#006400" strokeWidth={3} fill="none" />

          {/* Points - only show for shorter periods */}
          {dataPoints.length <= 14 && points.map((point: any, i: number) => (
            <Circle
              key={i}
              cx={point.x}
              cy={point.y}
              r={5}
              fill="#006400"
              stroke="#FFFFFF"
              strokeWidth={2}
            />
          ))}
        </Svg>

        <View style={styles.chartLabels}>
          {points.map((point: any, i: number) => (
            <Text
              key={i}
              style={[
                styles.chartLabel,
                i % labelSkip !== 0 && i !== points.length - 1 && { opacity: 0 }
              ]}
            >
              {point.date}
            </Text>
          ))}
        </View>
      </View>
    );
  };

  // Date range presets
  const DATE_RANGES = [
    { days: 7, label: '7J' },
    { days: 14, label: '14J' },
    { days: 30, label: '30J' },
    { days: 90, label: '90J' },
    { days: 365, label: '1A' },
  ];

  if (!dashboard) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Chargement du tableau de bord...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.logoContainer}>
            <Text style={styles.logoEmoji}>🌾</Text>
          </View>
          <View>
            <Text style={styles.appName}>AgriConnect</Text>
            <View style={styles.roleBadgeContainer}>
              <View style={[
                styles.roleBadge,
                isSuperAdmin ? styles.roleBadgeSuper : styles.roleBadgeOperator
              ]}>
                <Ionicons
                  name={isSuperAdmin ? 'shield-checkmark' : 'eye'}
                  size={10}
                  color={isSuperAdmin ? '#006400' : '#FF9500'}
                />
                <Text style={[
                  styles.roleBadgeText,
                  { color: isSuperAdmin ? '#006400' : '#FF9500' }
                ]}>
                  {isSuperAdmin ? 'Super Admin' : 'Opérateur'}
                </Text>
              </View>
            </View>
          </View>
        </View>
        <TouchableOpacity
          style={styles.notificationButton}
          onPress={() => setShowNotifications(true)}
        >
          <Ionicons name="notifications" size={22} color="#006400" />
          {unreadCount > 0 && (
            <View style={styles.notificationBadge}>
              <Text style={styles.notificationBadgeText}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Section tabs */}
      <View style={styles.sectionTabsContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sectionTabs}
        >
          {[
            { id: 'dashboard', label: 'Vue d\'ensemble', icon: 'grid' },
            { id: 'orders', label: 'Commandes', icon: 'receipt' },
            { id: 'users', label: 'Vérifications', icon: 'people' },
            { id: 'activity', label: 'Activité', icon: 'pulse' },
          ].map((tab: any) => (
            <TouchableOpacity
              key={tab.id}
              style={[
                styles.sectionTab,
                activeSection === tab.id && styles.sectionTabActive,
              ]}
              onPress={() => setActiveSection(tab.id)}
            >
              <Ionicons
                name={tab.icon}
                size={16}
                color={activeSection === tab.id ? '#FFFFFF' : '#666'}
              />
              <Text
                style={[
                  styles.sectionTabText,
                  activeSection === tab.id && styles.sectionTabTextActive,
                ]}
              >
                {tab.label}
              </Text>
              {tab.id === 'users' && dashboard.pending_verifications > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{dashboard.pending_verifications}</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
        showsVerticalScrollIndicator={false}
      >
        {activeSection === 'dashboard' && (
          <>
            {/* KPI Cards */}
            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, styles.kpiCardPrimary]}>
                <View style={styles.kpiHeader}>
                  <Text style={styles.kpiLabelWhite}>GMV Aujourd'hui</Text>
                  <View style={styles.kpiIconContainerWhite}>
                    <Ionicons
                      name={dashboard.orders.gmv_growth >= 0 ? "trending-up" : "trending-down"}
                      size={16}
                      color="#FFFFFF"
                    />
                  </View>
                </View>
                <Text style={styles.kpiValueWhite}>
                  {formatCurrency(dashboard.orders.today_gmv)}
                </Text>
                <Text style={styles.kpiUnitWhite}>FCFA</Text>
                <View style={styles.kpiGrowth}>
                  <Text style={[styles.kpiGrowthTextWhite, {
                    color: dashboard.orders.gmv_growth >= 0 ? '#B8E6D0' : '#FFB8B8'
                  }]}>
                    {dashboard.orders.gmv_growth >= 0 ? '↑' : '↓'} {Math.abs(dashboard.orders.gmv_growth)}%
                  </Text>
                  <Text style={styles.kpiGrowthLabelWhite}>vs hier</Text>
                </View>
              </View>

              <View style={styles.kpiCard}>
                <View style={styles.kpiHeader}>
                  <Text style={styles.kpiLabel}>Commandes en cours</Text>
                  <View style={styles.kpiIconContainer}>
                    <Ionicons name="cube" size={16} color="#006400" />
                  </View>
                </View>
                <Text style={styles.kpiValue}>{dashboard.orders.in_progress}</Text>
                <Text style={styles.kpiSubtitle}>
                  sur {dashboard.orders.total} au total
                </Text>
              </View>

              <View style={styles.kpiCard}>
                <View style={styles.kpiHeader}>
                  <Text style={styles.kpiLabel}>Taux de livraison</Text>
                  <View style={[styles.kpiIconContainer, { backgroundColor: '#E8F5E9' }]}>
                    <Ionicons name="checkmark-circle" size={16} color="#34C759" />
                  </View>
                </View>
                <Text style={styles.kpiValue}>{dashboard.orders.delivery_rate}%</Text>
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${dashboard.orders.delivery_rate}%` },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.kpiCard}>
                <View style={styles.kpiHeader}>
                  <Text style={styles.kpiLabel}>Utilisateurs</Text>
                  <View style={[styles.kpiIconContainer, { backgroundColor: '#FFF3E0' }]}>
                    <Ionicons name="people" size={16} color="#FF9500" />
                  </View>
                </View>
                <Text style={styles.kpiValue}>{dashboard.users.total}</Text>
                <Text style={styles.kpiSubtitle}>
                  {dashboard.users.farmers} 👨‍🌾 · {dashboard.users.buyers} 🛍️
                </Text>
              </View>
            </View>

            {/* Alerts Section */}
            {(dashboard.pending_verifications > 0 || dashboard.open_disputes > 0) && (
              <View style={styles.alertsSection}>
                {dashboard.pending_verifications > 0 && (
                  <TouchableOpacity
                    style={[styles.alertCard, { backgroundColor: '#FFF9E6' }]}
                    onPress={() => setActiveSection('users')}
                  >
                    <View style={[styles.alertIcon, { backgroundColor: '#FFB800' }]}>
                      <Ionicons name="alert-circle" size={20} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.alertTitle}>
                        {dashboard.pending_verifications} vérification(s) en attente
                      </Text>
                      <Text style={styles.alertSubtitle}>Toucher pour examiner</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#999" />
                  </TouchableOpacity>
                )}
                {dashboard.open_disputes > 0 && (
                  <View style={[styles.alertCard, { backgroundColor: '#FFEBEE' }]}>
                    <View style={[styles.alertIcon, { backgroundColor: '#FF3B30' }]}>
                      <Ionicons name="warning" size={20} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.alertTitle}>
                        {dashboard.open_disputes} litige(s) ouvert(s)
                      </Text>
                      <Text style={styles.alertSubtitle}>Nécessite une action</Text>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* GMV Chart */}
            <View style={styles.chartSection}>
              <View style={styles.chartHeader}>
                <View>
                  <Text style={styles.chartTitle}>Évolution du GMV</Text>
                  <Text style={styles.chartSubtitle}>7 derniers jours</Text>
                </View>
                <View style={styles.chartTotal}>
                  <Text style={styles.chartTotalLabel}>Total période</Text>
                  <Text style={styles.chartTotalValue}>
                    {formatCurrency(dashboard.gmv_7days.reduce((sum: number, d: any) => sum + d.gmv, 0))} FCFA
                  </Text>
                </View>
              </View>
              <GmvChart />
            </View>

            {/* Quick stats */}
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{dashboard.offers.active}</Text>
                <Text style={styles.statLabel}>Offres actives</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{dashboard.users.verified}</Text>
                <Text style={styles.statLabel}>Vérifiés</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{dashboard.orders.completed}</Text>
                <Text style={styles.statLabel}>Livrées</Text>
              </View>
            </View>
          </>
        )}

        {activeSection === 'orders' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Commandes récentes</Text>
            {recentOrders.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyEmoji}>📋</Text>
                <Text style={styles.emptyTitle}>Aucune commande</Text>
              </View>
            ) : (
              recentOrders.map((order: any) => (
                <View key={order._id} style={styles.orderCard}>
                  <View style={styles.orderCardHeader}>
                    <View>
                      <Text style={styles.orderId}>#{order._id.slice(-6).toUpperCase()}</Text>
                      <Text style={styles.orderProduct}>{order.product}</Text>
                    </View>
                    <View style={[styles.statusPill, { backgroundColor: STATUS_COLORS[order.status] }]}>
                      <Text style={styles.statusPillText}>{STATUS_LABELS[order.status]}</Text>
                    </View>
                  </View>
                  <View style={styles.orderCardBody}>
                    <View style={styles.orderRow}>
                      <Ionicons name="person" size={14} color="#666" />
                      <Text style={styles.orderRowText}>{order.buyer_name}</Text>
                    </View>
                    <View style={styles.orderRow}>
                      <Ionicons name="leaf" size={14} color="#666" />
                      <Text style={styles.orderRowText}>{order.farmer_name}</Text>
                    </View>
                  </View>
                  <View style={styles.orderCardFooter}>
                    <Text style={styles.orderAmount}>
                      {formatCurrency(order.total)} FCFA
                    </Text>
                    <Text style={styles.orderTime}>
                      {getTimeAgo(order.created_at)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {activeSection === 'users' && (
          <View style={styles.section}>
            <View style={styles.sectionTitleRow}>
              <Text style={styles.sectionTitle}>
                Utilisateurs en attente ({pendingUsers.length})
              </Text>
              {!isSuperAdmin && (
                <View style={styles.readOnlyBadge}>
                  <Ionicons name="eye" size={12} color="#FF9500" />
                  <Text style={styles.readOnlyText}>Lecture seule</Text>
                </View>
              )}
            </View>
            {pendingUsers.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyEmoji}>✅</Text>
                <Text style={styles.emptyTitle}>Aucune vérification en attente</Text>
              </View>
            ) : (
              pendingUsers.map((pu: any) => (
                <View key={pu._id} style={styles.userCard}>
                  <View style={styles.userAvatar}>
                    <Text style={styles.userAvatarText}>
                      {pu.name?.charAt(0).toUpperCase() || '?'}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.userName}>{pu.name}</Text>
                    <Text style={styles.userInfo}>{pu.phone}</Text>
                    <View style={styles.userRoleTag}>
                      <Text style={styles.userRoleText}>
                        {pu.role === 'farmer' ? '👨‍🌾 Producteur' : '🛍️ Acheteur'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.userActions}>
                    <TouchableOpacity
                      style={[styles.rejectButton, !isSuperAdmin && styles.buttonDisabled]}
                      onPress={() => handleVerifyUser(pu._id, false)}
                      disabled={!isSuperAdmin}
                    >
                      <Ionicons name="close" size={18} color={isSuperAdmin ? "#FF3B30" : "#CCC"} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.approveButton, !isSuperAdmin && styles.buttonDisabled]}
                      onPress={() => handleVerifyUser(pu._id, true)}
                      disabled={!isSuperAdmin}
                    >
                      <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {activeSection === 'activity' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Activité en direct</Text>
            {activityFeed.map((activity: any, index: number) => (
              <View key={index} style={styles.activityItem}>
                <View style={styles.activityIcon}>
                  <Text style={styles.activityEmoji}>{activity.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.activityMessage}>{activity.message}</Text>
                  <Text style={styles.activityTime}>{getTimeAgo(activity.timestamp)}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* Notifications Modal */}
      <Modal
        visible={showNotifications}
        animationType="slide"
        transparent
        onRequestClose={() => setShowNotifications(false)}
      >
        <View style={styles.notifModalOverlay}>
          <View style={styles.notifModalContent}>
            <View style={styles.notifModalHandle} />
            <View style={styles.notifModalHeader}>
              <View>
                <Text style={styles.notifModalTitle}>Notifications</Text>
                <Text style={styles.notifModalSubtitle}>
                  {unreadCount > 0 ? `${unreadCount} non lue(s)` : 'Tout est à jour'}
                </Text>
              </View>
              <View style={styles.notifModalActions}>
                {unreadCount > 0 && (
                  <TouchableOpacity
                    style={styles.markAllButton}
                    onPress={handleMarkAllRead}
                  >
                    <Text style={styles.markAllButtonText}>Tout marquer lu</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => setShowNotifications(false)}
                  style={styles.closeButton}
                >
                  <Ionicons name="close" size={22} color="#000" />
                </TouchableOpacity>
              </View>
            </View>

            {notifications.length === 0 ? (
              <View style={styles.notifEmpty}>
                <Text style={styles.notifEmptyEmoji}>🔕</Text>
                <Text style={styles.notifEmptyTitle}>Aucune notification</Text>
                <Text style={styles.notifEmptySubtitle}>
                  Les nouvelles alertes apparaîtront ici
                </Text>
              </View>
            ) : (
              <FlatList
                data={notifications}
                keyExtractor={(item: any) => item._id}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }: any) => (
                  <TouchableOpacity
                    style={[
                      styles.notifItem,
                      !item.read && styles.notifItemUnread,
                    ]}
                    onPress={() => !item.read && handleMarkRead(item._id)}
                  >
                    <View style={[
                      styles.notifIconContainer,
                      item.priority === 'critical' && styles.notifIconCritical,
                      item.priority === 'warning' && styles.notifIconWarning,
                    ]}>
                      <Text style={styles.notifIcon}>{item.icon}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.notifItemHeader}>
                        <Text style={styles.notifItemTitle}>{item.title}</Text>
                        {!item.read && <View style={styles.notifUnreadDot} />}
                      </View>
                      <Text style={styles.notifItemMessage} numberOfLines={2}>
                        {item.message}
                      </Text>
                      <Text style={styles.notifItemTime}>
                        {getTimeAgo(item.created_at)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7F9',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoEmoji: {
    fontSize: 22,
  },
  appName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '500',
  },
  notificationButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F5F5F7',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  // Section Tabs
  sectionTabsContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    height: 60,
  },
  sectionTabs: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  sectionTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: '#F5F5F7',
    flexShrink: 0,
  },
  sectionTabActive: {
    backgroundColor: '#006400',
  },
  sectionTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  sectionTabTextActive: {
    color: '#FFFFFF',
  },
  tabBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginLeft: 2,
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  // Content
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  // KPI Grid
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  kpiCardPrimary: {
    backgroundColor: '#006400',
    borderColor: '#006400',
  },
  kpiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  kpiLabel: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  kpiLabelWhite: {
    fontSize: 12,
    color: '#B8E6D0',
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  kpiIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  kpiIconContainerWhite: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  kpiValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000',
    letterSpacing: -1,
    marginBottom: 4,
  },
  kpiValueWhite: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -1,
    marginBottom: 2,
  },
  kpiUnitWhite: {
    fontSize: 11,
    color: '#B8E6D0',
    fontWeight: '600',
    marginBottom: 8,
  },
  kpiSubtitle: {
    fontSize: 11,
    color: '#8E8E93',
    fontWeight: '500',
  },
  kpiGrowth: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  kpiGrowthTextWhite: {
    fontSize: 12,
    fontWeight: '700',
  },
  kpiGrowthLabelWhite: {
    fontSize: 10,
    color: '#B8E6D0',
    fontWeight: '500',
  },
  progressBar: {
    height: 4,
    backgroundColor: '#F0F0F0',
    borderRadius: 2,
    marginTop: 8,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#34C759',
    borderRadius: 2,
  },
  // Alerts
  alertsSection: {
    gap: 10,
    marginBottom: 20,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
  },
  alertIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000',
    marginBottom: 2,
  },
  alertSubtitle: {
    fontSize: 12,
    color: '#666',
  },
  // Chart
  chartSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
    letterSpacing: -0.3,
  },
  chartSubtitle: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  chartTotal: {
    alignItems: 'flex-end',
  },
  chartTotalLabel: {
    fontSize: 11,
    color: '#8E8E93',
    fontWeight: '500',
  },
  chartTotalValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#006400',
    marginTop: 2,
  },
  chartContainer: {
    alignItems: 'center',
  },
  chartLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 16,
    marginTop: 8,
  },
  chartLabel: {
    fontSize: 10,
    color: '#8E8E93',
    fontWeight: '500',
  },
  // Stats Row
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '700',
    color: '#006400',
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: 11,
    color: '#8E8E93',
    fontWeight: '600',
    marginTop: 4,
  },
  // Section
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    letterSpacing: -0.4,
    marginBottom: 16,
  },
  empty: {
    alignItems: 'center',
    padding: 48,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    color: '#666',
    fontWeight: '600',
  },
  // Order card
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderId: {
    fontSize: 11,
    color: '#8E8E93',
    fontWeight: '600',
    marginBottom: 4,
  },
  orderProduct: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  orderCardBody: {
    gap: 6,
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F7',
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  orderRowText: {
    fontSize: 13,
    color: '#666',
  },
  orderCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#006400',
    letterSpacing: -0.3,
  },
  orderTime: {
    fontSize: 11,
    color: '#8E8E93',
    fontWeight: '500',
  },
  // User card
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#006400',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#000',
    marginBottom: 2,
  },
  userInfo: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 4,
  },
  userRoleTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#F5F5F7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  userRoleText: {
    fontSize: 11,
    color: '#666',
    fontWeight: '600',
  },
  userActions: {
    flexDirection: 'row',
    gap: 8,
  },
  rejectButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  approveButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#006400',
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Activity
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F5F5F7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activityEmoji: {
    fontSize: 18,
  },
  activityMessage: {
    fontSize: 13,
    color: '#000',
    fontWeight: '500',
    marginBottom: 2,
  },
  activityTime: {
    fontSize: 11,
    color: '#8E8E93',
    fontWeight: '500',
  },
  // Role badge
  roleBadgeContainer: {
    marginTop: 3,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  roleBadgeSuper: {
    backgroundColor: '#E8F5E9',
  },
  roleBadgeOperator: {
    backgroundColor: '#FFF3E0',
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  // Section title row
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  readOnlyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  readOnlyText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FF9500',
  },
  buttonDisabled: {
    opacity: 0.35,
  },
  // Notification Modal
  notifModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  notifModalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
    minHeight: '50%',
  },
  notifModalHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#D0D0D0',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  notifModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  notifModalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#000',
    letterSpacing: -0.5,
  },
  notifModalSubtitle: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '500',
    marginTop: 2,
  },
  notifModalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  markAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#E8F5E9',
    borderRadius: 12,
  },
  markAllButtonText: {
    color: '#006400',
    fontSize: 12,
    fontWeight: '700',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F5F5F7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifEmpty: {
    alignItems: 'center',
    padding: 48,
  },
  notifEmptyEmoji: {
    fontSize: 48,
    marginBottom: 12,
  },
  notifEmptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  notifEmptySubtitle: {
    fontSize: 13,
    color: '#8E8E93',
  },
  notifItem: {
    flexDirection: 'row',
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
    backgroundColor: '#F5F5F7',
    gap: 12,
  },
  notifItemUnread: {
    backgroundColor: '#F0FBF3',
    borderLeftWidth: 3,
    borderLeftColor: '#006400',
  },
  notifIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifIconCritical: {
    backgroundColor: '#FFEBEE',
  },
  notifIconWarning: {
    backgroundColor: '#FFF3E0',
  },
  notifIcon: {
    fontSize: 20,
  },
  notifItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  notifItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000',
    letterSpacing: -0.2,
  },
  notifUnreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#006400',
  },
  notifItemMessage: {
    fontSize: 12,
    color: '#666',
    lineHeight: 16,
    marginBottom: 4,
  },
  notifItemTime: {
    fontSize: 11,
    color: '#8E8E93',
    fontWeight: '500',
  },
});
