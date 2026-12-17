import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShop } from '../context/ShopContext';

const ADMIN_TABS = [
  {
    key: 'dashboard',
    label: 'ภาพรวมระบบ',
    icon: 'analytics-outline',
    activeIcon: 'analytics',
  },
  {
    key: 'users',
    label: 'จัดการผู้ใช้',
    icon: 'people-outline',
    activeIcon: 'people',
  },
  {
    key: 'products',
    label: 'ตรวจสอบสินค้า',
    icon: 'shield-checkmark-outline',
    activeIcon: 'shield-checkmark',
  },
  {
    key: 'inbox',
    label: 'กล่องข้อความ',
    icon: 'chatbox-ellipses-outline',
    activeIcon: 'chatbox-ellipses',
  },
];

export default function AdminTabBar({ activeTab, onChangeTab }) {
  const insets = useSafeAreaInsets();
  const { logout } = useShop();

  const handleLogoutPress = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('ต้องการออกจากระบบผู้ดูแล (Admin) ใช่หรือไม่?')) {
        logout();
      }
      return;
    }

    Alert.alert(
      'ออกจากระบบ',
      'ต้องการออกจากระบบผู้ดูแล (Admin) ใช่หรือไม่?',
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ออกจากระบบ',
          style: 'destructive',
          onPress: () => logout(),
        },
      ]
    );
  };

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: Math.max(insets.bottom, 8) },
      ]}
    >
      {ADMIN_TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabItem}
            onPress={() => onChangeTab(tab.key)}
            activeOpacity={0.75}
          >
            <Ionicons
              name={isActive ? tab.activeIcon : tab.icon}
              size={21}
              color={isActive ? '#0F146D' : '#777777'}
            />
            <Text
              style={[styles.label, isActive && styles.labelActive]}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}

      {/* ปุ่มออกจากระบบ */}
      <TouchableOpacity
        style={styles.tabItem}
        onPress={handleLogoutPress}
        activeOpacity={0.75}
      >
        <Ionicons name="log-out-outline" size={21} color="#D32F2F" />
        <Text style={[styles.label, styles.logoutLabel]} numberOfLines={1}>
          ออกจากระบบ
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EAEAEA',
    paddingTop: 8,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  label: {
    fontSize: 10,
    color: '#777777',
    marginTop: 3,
    fontWeight: '500',
  },
  labelActive: {
    color: '#0F146D',
    fontWeight: '700',
  },
  logoutLabel: {
    color: '#D32F2F',
    fontWeight: '700',
  },
});