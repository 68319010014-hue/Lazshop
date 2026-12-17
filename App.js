import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AdminTabBar from './src/components/AdminTabBar';
import BottomTabBar from './src/components/BottomTabBar';
import LoadingOverlay from './src/components/LoadingOverlay';
import SellerTabBar from './src/components/SellerTabBar';
import { ShopProvider, useShop } from './src/context/ShopContext';
import AdminDashboardScreen from './src/screens/admin/AdminDashboardScreen';
import AdminInboxScreen from './src/screens/admin/AdminInboxScreen';
import AdminProductsScreen from './src/screens/admin/AdminProductsScreen';
import AdminUsersScreen from './src/screens/admin/AdminUsersScreen';
import AiAssistantScreen from './src/screens/AiAssistantScreen';
import CartScreen from './src/screens/CartScreen';
import HomeScreen from './src/screens/HomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import OrderHistoryScreen from './src/screens/OrderHistoryScreen';
import ProductDetailScreen from './src/screens/ProductDetailScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import SellerDashboardScreen from './src/screens/seller/SellerDashboardScreen';
import SellerOrdersScreen from './src/screens/seller/SellerOrdersScreen';
import SellerProductsScreen from './src/screens/seller/SellerProductsScreen';
import SupportChatScreen from './src/screens/SupportChatScreen';

function RootNavigator() {
  const { user, userRole, authLoading, cartCount } = useShop();
  const [authScreen, setAuthScreen] = useState('login');
  const [activeTab, setActiveTab] = useState('home');
  const [sellerTab, setSellerTab] = useState('dashboard');
  const [adminTab, setAdminTab] = useState('dashboard');
  const [selectedProduct, setSelectedProduct] = useState(null);

  useEffect(() => {
    if (!user) {
      setSelectedProduct(null);
      setActiveTab('home');
      setSellerTab('dashboard');
      setAdminTab('dashboard');
    }
  }, [user]);

  if (authLoading) {
    return <LoadingOverlay visible message="กำลังตรวจสอบสถานะผู้ใช้..." />;
  }

  if (!user) {
    return (
      <>
        <StatusBar style="dark" />
        {authScreen === 'register' ? (
          <RegisterScreen onNavigateLogin={() => setAuthScreen('login')} />
        ) : (
          <LoginScreen onNavigateRegister={() => setAuthScreen('register')} />
        )}
      </>
    );
  }

  const effectiveMode = userRole || 'buyer';

  if (effectiveMode === 'admin') {
    const renderAdminTab = () => {
      switch (adminTab) {
        case 'users':
          return <AdminUsersScreen />;
        case 'products':
          return <AdminProductsScreen />;
        case 'inbox':
          return <AdminInboxScreen />;
        case 'dashboard':
        default:
          return <AdminDashboardScreen />;
      }
    };

    return (
      <View style={styles.appContainer}>
        <StatusBar style="light" />
        <View style={styles.screenContainer}>{renderAdminTab()}</View>
        <AdminTabBar
          activeTab={adminTab}
          onChangeTab={(tab) => setAdminTab(tab)}
        />
      </View>
    );
  }

  if (effectiveMode === 'seller') {
    const renderSellerTab = () => {
      switch (sellerTab) {
        case 'products':
          return <SellerProductsScreen />;
        case 'orders':
          return <SellerOrdersScreen />;
        case 'support':
          return <SupportChatScreen />;
        case 'dashboard':
        default:
          // ไม่ส่ง onSwitchToBuyer เพื่อเอาโหมดสลับผู้ซื้อออก
          return <SellerDashboardScreen />;
      }
    };

    return (
      <View style={styles.appContainer}>
        <StatusBar style="light" />
        <View style={styles.screenContainer}>{renderSellerTab()}</View>
        <SellerTabBar
          activeTab={sellerTab}
          onChangeTab={(tab) => setSellerTab(tab)}
        />
      </View>
    );
  }

  if (selectedProduct) {
    return (
      <>
        <StatusBar style="dark" />
        <ProductDetailScreen
          product={selectedProduct}
          onBack={() => setSelectedProduct(null)}
        />
      </>
    );
  }

  const renderBuyerTab = () => {
    switch (activeTab) {
      case 'ai':
        return <AiAssistantScreen />;
      case 'cart':
        return <CartScreen />;
      case 'support':
        return <SupportChatScreen />;
      case 'profile':
        return <OrderHistoryScreen />;
      case 'home':
      default:
        return (
          <HomeScreen onSelectProduct={(product) => setSelectedProduct(product)} />
        );
    }
  };

  return (
    <View style={styles.appContainer}>
      <StatusBar style="light" />
      <View style={styles.screenContainer}>{renderBuyerTab()}</View>
      <BottomTabBar
        activeTab={activeTab}
        onChangeTab={(tab) => {
          setSelectedProduct(null);
          setActiveTab(tab);
        }}
        cartCount={cartCount}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ShopProvider>
        <RootNavigator />
      </ShopProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  screenContainer: {
    flex: 1,
  },
});