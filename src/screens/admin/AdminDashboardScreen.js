import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useShop } from '../../context/ShopContext';
import {
  subscribeAllOrders,
  subscribeAllProducts,
  subscribeAllUsers,
} from '../../services/adminService';

export default function AdminDashboardScreen() {
  const { user, products: fallbackProducts } = useShop();
  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let uDone = false;
    let pDone = false;
    let oDone = false;

    // ตัดตัวหมุนโหลดอัตโนมัติภายใน 2.5 วินาที ป้องกันหน้าจอแอดมินค้าง
    const fallbackTimer = setTimeout(() => {
      if (isMounted) setLoading(false);
    }, 2500);

    const checkDone = () => {
      if (isMounted && uDone && pDone && oDone) {
        clearTimeout(fallbackTimer);
        setLoading(false);
      }
    };

    const unsubUsers = subscribeAllUsers(
      (list) => {
        if (!isMounted) return;
        setUsers(list);
        uDone = true;
        checkDone();
      },
      () => {
        uDone = true;
        checkDone();
      }
    );

    const unsubProducts = subscribeAllProducts(
      (list) => {
        if (!isMounted) return;
        setProducts(list);
        pDone = true;
        checkDone();
      },
      () => {
        pDone = true;
        checkDone();
      }
    );

    const unsubOrders = subscribeAllOrders(
      (list) => {
        if (!isMounted) return;
        setOrders(list);
        oDone = true;
        checkDone();
      },
      () => {
        oDone = true;
        checkDone();
      }
    );

    return () => {
      isMounted = false;
      clearTimeout(fallbackTimer);
      unsubUsers();
      unsubProducts();
      unsubOrders();
    };
  }, []);

  const activeProducts = useMemo(
    () => (products.length > 0 ? products : fallbackProducts || []),
    [products, fallbackProducts]
  );

  const analytics = useMemo(() => {
    let totalGmv = 0;
    const categorySales = {};

    orders.forEach((order) => {
      const explicitTotal = Number(order.totalAmount ?? order.totalPrice ?? 0);
      totalGmv += explicitTotal;

      const items = Array.isArray(order.items) ? order.items : [];
      items.forEach((item) => {
        const cat = item.category || 'อื่นๆ';
        const qty = Number(item.quantity || 1);
        categorySales[cat] = (categorySales[cat] || 0) + qty;
        if (!explicitTotal) {
          totalGmv += Number(item.price || 0) * qty;
        }
      });
    });

    if (Object.keys(categorySales).length === 0) {
      activeProducts.forEach((prod) => {
        const cat = prod.category || 'อื่นๆ';
        categorySales[cat] = (categorySales[cat] || 0) + Number(prod.sold || 0);
      });
    }

    let topCategory = 'ยังไม่มีข้อมูล';
    let topCategoryUnits = -1;
    Object.entries(categorySales).forEach(([cat, units]) => {
      if (units > topCategoryUnits) {
        topCategory = cat;
        topCategoryUnits = units;
      }
    });

    const buyerCount = users.filter((u) => (u.role || 'buyer') === 'buyer').length;
    const sellerCount = users.filter((u) => u.role === 'seller').length;
    const bannedCount = users.filter((u) => u.isBanned).length;

    return {
      totalGmv,
      totalOrders: orders.length,
      totalProducts: activeProducts.length,
      buyerCount,
      sellerCount,
      bannedCount,
      topCategory,
      topCategoryUnits: Math.max(0, topCategoryUnits),
    };
  }, [users, activeProducts, orders]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Admin Analytics</Text>
          <Text style={styles.headerSubtitle}>
            ภาพรวมแพลตฟอร์ม • {user?.displayName || user?.email}
          </Text>
        </View>
        <View style={styles.adminBadge}>
          <Ionicons name="shield-checkmark" size={16} color="#FFFFFF" />
          <Text style={styles.adminBadgeText}>ADMIN</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#F57224" />
          <Text style={styles.loadingText}>กำลังวิเคราะห์ข้อมูลระบบ...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.gmvCard}>
            <View style={styles.gmvHeader}>
              <Text style={styles.gmvLabel}>ยอดขายรวมทั้งระบบ (Total GMV)</Text>
              <Ionicons name="analytics" size={22} color="#FFD1B3" />
            </View>
            <Text style={styles.gmvValue}>
              ฿{analytics.totalGmv.toLocaleString('th-TH')}
            </Text>
            <Text style={styles.gmvNote}>
              จากคำสั่งซื้อทั้งหมด {analytics.totalOrders} ออเดอร์ | สินค้าในระบบ{' '}
              {analytics.totalProducts} รายการ
            </Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <View style={[styles.iconBg, { backgroundColor: '#EEF0FF' }]}>
                <Ionicons name="people-outline" size={24} color="#0F146D" />
              </View>
              <Text style={styles.statValue}>{analytics.buyerCount}</Text>
              <Text style={styles.statLabel}>จำนวนผู้ซื้อ (Buyers)</Text>
            </View>

            <View style={styles.statCard}>
              <View style={[styles.iconBg, { backgroundColor: '#FFF3E0' }]}>
                <Ionicons name="storefront-outline" size={24} color="#F57224" />
              </View>
              <Text style={styles.statValue}>{analytics.sellerCount}</Text>
              <Text style={styles.statLabel}>จำนวนผู้ขาย (Sellers)</Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <View style={[styles.iconBg, { backgroundColor: '#E8F5E9' }]}>
                <Ionicons name="receipt-outline" size={24} color="#2E7D32" />
              </View>
              <Text style={styles.statValue}>{analytics.totalOrders}</Text>
              <Text style={styles.statLabel}>ออเดอร์ทั้งหมด</Text>
            </View>

            <View style={styles.statCard}>
              <View style={[styles.iconBg, { backgroundColor: '#FDECEA' }]}>
                <Ionicons name="ban-outline" size={24} color="#D32F2F" />
              </View>
              <Text style={styles.statValue}>{analytics.bannedCount}</Text>
              <Text style={styles.statLabel}>บัญชีที่ถูกระงับ</Text>
            </View>
          </View>

          <View style={styles.topCategoryCard}>
            <View style={styles.topCategoryIcon}>
              <Ionicons name="trophy" size={28} color="#F57224" />
            </View>
            <View style={styles.topCategoryInfo}>
              <Text style={styles.topCategoryLabel}>
                หมวดหมู่สินค้าที่ขายดีที่สุด
              </Text>
              <Text style={styles.topCategoryValue}>
                {analytics.topCategory}
              </Text>
              <Text style={styles.topCategoryUnits}>
                ยอดขายสะสม {analytics.topCategoryUnits.toLocaleString('th-TH')}{' '}
                ชิ้น
              </Text>
            </View>
          </View>
        </ScrollView>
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
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F57224',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  adminBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 4,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    color: '#666666',
    fontSize: 14,
  },
  scrollContent: {
    padding: 16,
  },
  gmvCard: {
    backgroundColor: '#0F146D',
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
    elevation: 3,
    shadowColor: '#0F146D',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  gmvHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  gmvLabel: {
    color: '#D0D5FF',
    fontSize: 14,
    fontWeight: '600',
  },
  gmvValue: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    marginTop: 8,
  },
  gmvNote: {
    color: '#FFD1B3',
    fontSize: 12,
    marginTop: 6,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  statCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  iconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#222222',
  },
  statLabel: {
    fontSize: 12,
    color: '#666666',
    marginTop: 2,
  },
  topCategoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFE0CC',
    elevation: 2,
  },
  topCategoryIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#FFF3E0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  topCategoryInfo: {
    flex: 1,
  },
  topCategoryLabel: {
    fontSize: 12,
    color: '#666666',
    fontWeight: '600',
  },
  topCategoryValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F146D',
    marginTop: 2,
  },
  topCategoryUnits: {
    fontSize: 12,
    color: '#F57224',
    fontWeight: '600',
    marginTop: 2,
  },
});