import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TABS = [
  {
    key: 'home',
    label: 'หน้าแรก',
    icon: 'home-outline',
    activeIcon: 'home',
  },
  {
    key: 'ai',
    label: 'AI ผู้ช่วยช้อป',
    icon: 'sparkles-outline',
    activeIcon: 'sparkles',
  },
  {
    key: 'cart',
    label: 'ตะกร้าสินค้า',
    icon: 'cart-outline',
    activeIcon: 'cart',
  },
  {
    key: 'profile',
    label: 'ประวัติ/โปรไฟล์',
    icon: 'person-outline',
    activeIcon: 'person',
  },
];

export default function BottomTabBar({ activeTab, onChangeTab, cartCount = 0 }) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: Math.max(insets.bottom, 8) },
      ]}
    >
      {TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        const showBadge = tab.key === 'cart' && cartCount > 0;

        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabItem}
            onPress={() => onChangeTab(tab.key)}
            activeOpacity={0.75}
          >
            <View style={styles.iconWrapper}>
              <Ionicons
                name={isActive ? tab.activeIcon : tab.icon}
                size={22}
                color={isActive ? '#F57224' : '#777777'}
              />
              {showBadge ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {cartCount > 99 ? '99+' : cartCount}
                  </Text>
                </View>
              ) : null}
            </View>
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
  iconWrapper: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    backgroundColor: '#D32F2F',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  label: {
    fontSize: 11,
    color: '#777777',
    marginTop: 3,
    fontWeight: '500',
  },
  labelActive: {
    color: '#F57224',
    fontWeight: '700',
  },
});
