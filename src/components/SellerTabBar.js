import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SELLER_TABS = [
  {
    key: 'dashboard',
    label: 'ภาพรวมร้านค้า',
    icon: 'stats-chart-outline',
    activeIcon: 'stats-chart',
  },
  {
    key: 'products',
    label: 'จัดการสินค้า',
    icon: 'cube-outline',
    activeIcon: 'cube',
  },
  {
    key: 'orders',
    label: 'จัดการคำสั่งซื้อ',
    icon: 'receipt-outline',
    activeIcon: 'receipt',
  },
];

export default function SellerTabBar({ activeTab, onChangeTab }) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: Math.max(insets.bottom, 8) },
      ]}
    >
      {SELLER_TABS.map((tab) => {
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
              size={22}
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
  },
  label: {
    fontSize: 11,
    color: '#777777',
    marginTop: 3,
    fontWeight: '500',
  },
  labelActive: {
    color: '#0F146D',
    fontWeight: '700',
  },
});
