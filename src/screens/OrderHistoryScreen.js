import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingOverlay from '../components/LoadingOverlay';
import { useShop } from '../context/ShopContext';

export default function OrderHistoryScreen({ onSwitchToSeller }) {
  const { user, logout } = useShop();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = () => {
    Alert.alert('ออกจากระบบ', 'คุณต้องการออกจากระบบใช่หรือไม่?', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ออกจากระบบ',
        style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          try {
            const result = await logout();
            if (!result.success) {
              Alert.alert('เกิดข้อผิดพลาด', result.message);
            }
          } finally {
            setLoggingOut(false);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <LoadingOverlay visible={loggingOut} message="กำลังออกจากระบบ..." />
      <View style={styles.header}>
        <View style={styles.profileRow}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={28} color="#0F146D" />
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.name}>
              {user?.displayName || 'สมาชิก LazShop'}
            </Text>
            <Text style={styles.email}>{user?.email}</Text>
          </View>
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

      <View style={styles.sellerBanner}>
        <View style={styles.sellerBannerTextGroup}>
          <Text style={styles.sellerBannerTitle}>ต้องการขายสินค้า?</Text>
          <Text style={styles.sellerBannerSubtitle}>
            จัดการร้านค้า สินค้า และคำสั่งซื้อของคุณ
          </Text>
        </View>
        <TouchableOpacity
          style={styles.sellerSwitchButton}
          onPress={onSwitchToSeller}
          activeOpacity={0.85}
        >
          <Ionicons name="storefront" size={16} color="#FFFFFF" />
          <Text style={styles.sellerSwitchText}>โหมดผู้ขาย</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Ionicons name="receipt-outline" size={52} color="#CCCCCC" />
        <Text style={styles.emptyTitle}>ประวัติการสั่งซื้อ</Text>
        <Text style={styles.emptySubtitle}>
          รายการคำสั่งซื้อของคุณจะแสดงที่นี่หลังจากทำการสั่งซื้อสินค้า
        </Text>
      </View>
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
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  profileInfo: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  email: {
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
  sellerBanner: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: 14,
    padding: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E6E9F5',
    elevation: 1,
  },
  sellerBannerTextGroup: {
    flex: 1,
    marginRight: 10,
  },
  sellerBannerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F146D',
  },
  sellerBannerSubtitle: {
    fontSize: 12,
    color: '#666666',
    marginTop: 2,
  },
  sellerSwitchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F146D',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  sellerSwitchText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 5,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#444444',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#888888',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
});
