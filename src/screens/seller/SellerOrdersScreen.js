import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingOverlay from '../../components/LoadingOverlay';
import { useShop } from '../../context/ShopContext';
import {
  ORDER_STATUS_FLOW,
  subscribeSellerOrders,
  updateOrderStatus,
} from '../../services/orderService';

function getNextOrderStatus(currentStatus) {
  const idx = ORDER_STATUS_FLOW.indexOf(currentStatus);
  if (idx === -1) return ORDER_STATUS_FLOW[1];
  if (idx < ORDER_STATUS_FLOW.length - 1) {
    return ORDER_STATUS_FLOW[idx + 1];
  }
  return null;
}

function getStatusColor(status) {
  if (status === 'จัดส่งสำเร็จ') return '#2E7D32';
  if (status === 'จัดส่งแล้ว') return '#0F146D';
  return '#F57224';
}

export default function SellerOrdersScreen() {
  const { user, logout } = useShop();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const fallbackTimer = setTimeout(() => {
      if (isMounted) setLoading(false);
    }, 2500);

    const unsubscribe = subscribeSellerOrders(
      user.uid,
      (list) => {
        if (!isMounted) return;
        clearTimeout(fallbackTimer);
        setOrders(list);
        setLoading(false);
      },
      () => {
        if (!isMounted) return;
        clearTimeout(fallbackTimer);
        setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, [user?.uid]);

  const handleAdvanceStatus = async (order) => {
    const currentStatus = order.status || ORDER_STATUS_FLOW[0];
    const nextStatus = getNextOrderStatus(currentStatus);
    if (!nextStatus) return;

    setUpdating(true);
    try {
      await Promise.race([
        updateOrderStatus(order.id, nextStatus),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
      Alert.alert(
        'อัปเดตสถานะสำเร็จ',
        `เปลี่ยนสถานะเป็น "${nextStatus}" เรียบร้อยแล้ว`
      );
    } catch {
      Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถอัปเดตสถานะคำสั่งซื้อได้');
    } finally {
      setUpdating(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('ออกจากระบบ', 'คุณต้องการออกจากระบบใช่หรือไม่?', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ออกจากระบบ',
        style: 'destructive',
        onPress: async () => {
          setUpdating(true);
          try {
            const result = await logout();
            if (!result.success) {
              Alert.alert('เกิดข้อผิดพลาด', result.message);
            }
          } finally {
            setUpdating(false);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <LoadingOverlay visible={updating} message="กำลังดำเนินการ..." />
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>จัดการคำสั่งซื้อ</Text>
          <Text style={styles.headerSubtitle}>
            ออเดอร์ของร้าน ({orders.length} รายการ)
          </Text>
        </View>
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.85}
        >
          <Ionicons name="log-out-outline" size={18} color="#FFFFFF" />
          <Text style={styles.logoutText}>ออกจากระบบ</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#F57224" />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const status = item.status || ORDER_STATUS_FLOW[0];
            const nextStatus = getNextOrderStatus(status);
            const items = Array.isArray(item.items) ? item.items : [];
            const sellerItems = items.filter(
              (prod) =>
                prod.sellerId === user?.uid || item.sellerId === user?.uid
            );

            const recipientName =
              item.recipientName ||
              item.customerName ||
              item.shippingInfo?.name ||
              'ไม่ระบุชื่อผู้รับ';
            const recipientPhone =
              item.phone || item.shippingInfo?.phone || 'ไม่ระบุเบอร์โทร';
            const recipientAddress =
              item.address || item.shippingInfo?.address || 'ไม่ระบุที่อยู่';

            return (
              <View style={styles.orderCard}>
                <View style={styles.orderTopRow}>
                  <Text style={styles.orderId}>
                    คำสั่งซื้อ #{item.id.slice(0, 8).toUpperCase()}
                  </Text>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: getStatusColor(status) },
                    ]}
                  >
                    <Text style={styles.statusBadgeText}>{status}</Text>
                  </View>
                </View>

                <View style={styles.customerBox}>
                  <View style={styles.infoRow}>
                    <Ionicons name="person-outline" size={15} color="#0F146D" />
                    <Text style={styles.infoText}>{recipientName}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Ionicons name="call-outline" size={15} color="#0F146D" />
                    <Text style={styles.infoText}>{recipientPhone}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Ionicons
                      name="location-outline"
                      size={15}
                      color="#0F146D"
                    />
                    <Text style={styles.infoText}>{recipientAddress}</Text>
                  </View>
                </View>

                <View style={styles.itemsBox}>
                  <Text style={styles.itemsTitle}>รายการสินค้าที่สั่ง:</Text>
                  {sellerItems.map((prod, idx) => (
                    <View
                      key={`${prod.id || prod.productId || idx}`}
                      style={styles.itemLine}
                    >
                      <Text style={styles.itemName} numberOfLines={1}>
                        • {prod.name} x{prod.quantity}
                      </Text>
                      <Text style={styles.itemPrice}>
                        ฿
                        {(
                          Number(prod.price || 0) * Number(prod.quantity || 1)
                        ).toLocaleString('th-TH')}
                      </Text>
                    </View>
                  ))}
                </View>

                {nextStatus ? (
                  <TouchableOpacity
                    style={styles.advanceButton}
                    onPress={() => handleAdvanceStatus(item)}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="checkmark-done-outline"
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={styles.advanceButtonText}>
                      อัปเดตเป็น &quot;{nextStatus}&quot;
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.completedBanner}>
                    <Ionicons
                      name="checkmark-circle"
                      size={18}
                      color="#2E7D32"
                    />
                    <Text style={styles.completedText}>
                      จัดส่งสำเร็จเรียบร้อยแล้ว
                    </Text>
                  </View>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={56} color="#CCCCCC" />
              <Text style={styles.emptyTitle}>ยังไม่มีคำสั่งซื้อเข้ามา</Text>
              <Text style={styles.emptySubtitle}>
                เมื่อลูกค้าสั่งซื้อสินค้าของร้านคุณ รายการจะแสดงที่นี่แบบ Real-time
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  header: {
    backgroundColor: '#0F146D',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#D0D5FF',
    marginTop: 2,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F57224',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  logoutText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 4,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 14,
    paddingBottom: 24,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  orderTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  orderId: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F146D',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  customerBox: {
    backgroundColor: '#F8F9FC',
    borderRadius: 10,
    padding: 10,
    gap: 5,
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoText: {
    fontSize: 13,
    color: '#333333',
    marginLeft: 6,
    flex: 1,
  },
  itemsBox: {
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
    paddingTop: 10,
    marginBottom: 12,
  },
  itemsTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#666666',
    marginBottom: 6,
  },
  itemLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  itemName: {
    fontSize: 13,
    color: '#222222',
    flex: 1,
    marginRight: 8,
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F57224',
  },
  advanceButton: {
    backgroundColor: '#F57224',
    height: 42,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  advanceButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 6,
  },
  completedBanner: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    paddingVertical: 10,
    borderRadius: 10,
  },
  completedText: {
    color: '#2E7D32',
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#555555',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#888888',
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
});