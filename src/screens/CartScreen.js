import { Ionicons } from '@expo/vector-icons';
import {
  addDoc,
  collection,
  doc,
  increment,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
// หากไฟล์นี้อยู่ใน src/screens/buyer/ ให้เปลี่ยน '../' เป็น '../../' ใน 2 บรรทัดล่างนี้
import { db } from '../config/firebase';
import { useShop } from '../context/ShopContext';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80';

function buildFallbackPromptPayQr(sellerName, amount) {
  const payload = `PromptPay|LazShop|${sellerName}|THB:${amount}`;
  return `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(
    payload
  )}`;
}

export default function CartScreen() {
  const {
    user,
    cart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    refreshProducts,
    getSellerQrCode,
  } = useShop();

  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('เก็บเงินปลายทาง (COD)');
  const [submitting, setSubmitting] = useState(false);

  // เก็บ QR Code ของแต่ละร้านค้าที่อยู่ในตะกร้า
  const [sellerQrMap, setSellerQrMap] = useState({});
  const [loadingQr, setLoadingQr] = useState(false);

  const totalPrice = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0),
        0
      ),
    [cart]
  );

  const totalItems = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    [cart]
  );

  // จัดกลุ่มสินค้าตามร้านค้า เพื่อแสดง QR Code ของแต่ละร้านได้ถูกต้อง
  const sellerGroups = useMemo(() => {
    const map = new Map();
    cart.forEach((item) => {
      const sId = item.sellerId || 'official_store';
      const sName = item.sellerName || 'LazShop Official';
      const sub = Number(item.price || 0) * Number(item.quantity || 1);
      if (!map.has(sId)) {
        map.set(sId, { sellerId: sId, sellerName: sName, amount: 0 });
      }
      map.get(sId).amount += sub;
    });
    return Array.from(map.values());
  }, [cart]);

  // โหลด QR Code ของร้านค้าเมื่อลูกค้าเลือกชำระผ่าน QR PromptPay
  useEffect(() => {
    if (!checkoutVisible || paymentMethod !== 'โอนเงิน / QR PromptPay') return;
    let isMounted = true;

    const loadAllSellerQrs = async () => {
      setLoadingQr(true);
      const nextMap = {};
      for (const group of sellerGroups) {
        const customQr = await getSellerQrCode(group.sellerId);
        nextMap[group.sellerId] = {
          qrUri:
            customQr ||
            buildFallbackPromptPayQr(group.sellerName, group.amount),
          isCustomShopQr: Boolean(customQr),
        };
      }
      if (isMounted) {
        setSellerQrMap(nextMap);
        setLoadingQr(false);
      }
    };

    loadAllSellerQrs();

    return () => {
      isMounted = false;
    };
  }, [checkoutVisible, paymentMethod, sellerGroups, getSellerQrCode]);

  const handleConfirmOrder = async () => {
    if (submitting) return;

    if (!customerName.trim()) {
      Alert.alert('ข้อมูลไม่ครบ', 'กรุณากรอกชื่อ-นามสกุลผู้รับสินค้า');
      return;
    }
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    if (cleanPhone.length !== 10) {
      Alert.alert('เบอร์โทรไม่ถูกต้อง', 'กรุณากรอกเบอร์โทรศัพท์มือถือ 10 หลัก');
      return;
    }
    if (!address.trim()) {
      Alert.alert('ข้อมูลไม่ครบ', 'กรุณากรอกที่อยู่สำหรับจัดส่งสินค้า');
      return;
    }

    setSubmitting(true);
    try {
      const orderItems = cart.map((item) => ({
        productId: item.id,
        name: item.name,
        category: item.category || 'Electronics',
        price: Number(item.price || 0),
        quantity: Number(item.quantity || 1),
        sellerId: item.sellerId || 'official_store',
        sellerName: item.sellerName || 'LazShop Official',
        imageUrl: item.imageUrl || FALLBACK_IMAGE,
      }));

      const orderData = {
        buyerId: user?.uid || 'guest_buyer',
        buyerEmail: user?.email || '',
        customerName: customerName.trim(),
        phone: cleanPhone,
        address: address.trim(),
        paymentMethod,
        paymentStatus:
          paymentMethod === 'โอนเงิน / QR PromptPay'
            ? 'ชำระผ่าน QR แล้ว'
            : 'รอชำระปลายทาง',
        items: orderItems,
        totalPrice,
        status: 'กำลังเตรียมจัดส่ง',
        createdAt: serverTimestamp(),
      };

      await Promise.race([
        addDoc(collection(db, 'orders'), orderData),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);

      Promise.all(
        orderItems.map((item) =>
          updateDoc(doc(db, 'products', item.productId), {
            stock: increment(-item.quantity),
            sold: increment(item.quantity),
          }).catch(() => { })
        )
      );

      clearCart();
      setCheckoutVisible(false);
      if (refreshProducts) refreshProducts();

      Alert.alert(
        'สั่งซื้อสำเร็จ!',
        `ขอบคุณคุณ ${customerName.trim()} คำสั่งซื้อยอดรวม ฿${totalPrice.toLocaleString()} ถูกบันทึกเรียบร้อยแล้ว`
      );
    } catch {
      Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถบันทึกคำสั่งซื้อได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setSubmitting(false);
    }
  };

  const renderCartItem = ({ item }) => {
    const maxStock = Number(item.stock ?? 99);
    const qty = Number(item.quantity || 1);

    return (
      <View style={styles.itemCard}>
        <Image
          source={{ uri: item.imageUrl || FALLBACK_IMAGE }}
          style={styles.itemImage}
        />
        <View style={styles.itemInfo}>
          <Text style={styles.itemName} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={styles.sellerText}>
            ร้าน: {item.sellerName || 'LazShop Official'}
          </Text>
          <Text style={styles.itemPrice}>
            ฿{Number(item.price || 0).toLocaleString()}
          </Text>

          <View style={styles.actionRow}>
            <View style={styles.qtyBox}>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={() => updateCartQuantity(item.id, qty - 1)}
              >
                <Ionicons name="remove" size={16} color="#333" />
              </TouchableOpacity>
              <Text style={styles.qtyText}>{qty}</Text>
              <TouchableOpacity
                style={[styles.qtyBtn, qty >= maxStock && styles.qtyBtnDisabled]}
                onPress={() => {
                  if (qty >= maxStock) {
                    Alert.alert('สินค้าถึงจำนวนสูงสุด', `มีสต็อกคงเหลือ ${maxStock} ชิ้น`);
                    return;
                  }
                  updateCartQuantity(item.id, qty + 1);
                }}
              >
                <Ionicons
                  name="add"
                  size={16}
                  color={qty >= maxStock ? '#CCC' : '#333'}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => removeFromCart(item.id)}
              style={styles.deleteBtn}
            >
              <Ionicons name="trash-outline" size={20} color="#D32F2F" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ตะกร้าสินค้า ({totalItems})</Text>
        {cart.length > 0 && (
          <TouchableOpacity onPress={clearCart}>
            <Text style={styles.clearText}>ล้างตะกร้า</Text>
          </TouchableOpacity>
        )}
      </View>

      {cart.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="cart-outline" size={72} color="#CCCCCC" />
          <Text style={styles.emptyTitle}>ยังไม่มีสินค้าในตะกร้า</Text>
          <Text style={styles.emptySub}>
            เลือกสินค้าที่ถูกใจจากหน้าแรกแล้วกดเพิ่มลงตะกร้าได้เลย
          </Text>
        </View>
      ) : (
        <>
          <FlatList
            data={cart}
            keyExtractor={(item) => item.id}
            renderItem={renderCartItem}
            contentContainerStyle={styles.listContent}
          />

          <View style={styles.footer}>
            <View>
              <Text style={styles.totalLabel}>ยอดรวมทั้งหมด</Text>
              <Text style={styles.totalValue}>฿{totalPrice.toLocaleString()}</Text>
            </View>
            <TouchableOpacity
              style={styles.checkoutBtn}
              onPress={() => {
                if (!customerName && user?.displayName) {
                  setCustomerName(user.displayName);
                }
                setCheckoutVisible(true);
              }}
            >
              <Text style={styles.checkoutBtnText}>ชำระเงิน ({totalItems})</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* หน้าต่างยืนยันคำสั่งซื้อและแสดง QR Code */}
      <Modal
        visible={checkoutVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCheckoutVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ข้อมูลการจัดส่งและชำระเงิน</Text>
              <TouchableOpacity onPress={() => setCheckoutVisible(false)}>
                <Ionicons name="close" size={24} color="#555" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>ชื่อ-นามสกุล ผู้รับ *</Text>
              <TextInput
                style={styles.input}
                placeholder="เช่น สมชาย ใจดี"
                value={customerName}
                onChangeText={setCustomerName}
              />

              <Text style={styles.inputLabel}>เบอร์โทรศัพท์ (10 หลัก) *</Text>
              <TextInput
                style={styles.input}
                placeholder="08XXXXXXXX"
                keyboardType="phone-pad"
                maxLength={10}
                value={phone}
                onChangeText={setPhone}
              />

              <Text style={styles.inputLabel}>ที่อยู่จัดส่ง *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด รหัสไปรษณีย์"
                multiline
                numberOfLines={3}
                value={address}
                onChangeText={setAddress}
              />

              <Text style={styles.inputLabel}>วิธีชำระเงิน</Text>
              <View style={styles.paymentRow}>
                {['เก็บเงินปลายทาง (COD)', 'โอนเงิน / QR PromptPay'].map(
                  (method) => (
                    <TouchableOpacity
                      key={method}
                      style={[
                        styles.paymentChip,
                        paymentMethod === method && styles.paymentChipActive,
                      ]}
                      onPress={() => setPaymentMethod(method)}
                    >
                      <Text
                        style={[
                          styles.paymentChipText,
                          paymentMethod === method &&
                          styles.paymentChipTextActive,
                        ]}
                      >
                        {method}
                      </Text>
                    </TouchableOpacity>
                  )
                )}
              </View>

              {/* กล่องแสดง QR Code ของร้านค้าเมื่อเลือกชำระผ่าน QR PromptPay */}
              {paymentMethod === 'โอนเงิน / QR PromptPay' ? (
                <View style={styles.qrPaymentCard}>
                  <View style={styles.qrBannerHeader}>
                    <Ionicons name="qr-code" size={18} color="#FFFFFF" />
                    <Text style={styles.qrBannerHeaderText}>
                      สแกน QR Code เพื่อชำระเงินให้ร้านค้า
                    </Text>
                  </View>

                  {loadingQr ? (
                    <View style={styles.qrLoadingBox}>
                      <ActivityIndicator size="small" color="#0F146D" />
                      <Text style={styles.qrLoadingText}>
                        กำลังโหลด QR Code ของร้านค้า...
                      </Text>
                    </View>
                  ) : (
                    sellerGroups.map((group) => {
                      const info = sellerQrMap[group.sellerId];
                      const qrSrc =
                        info?.qrUri ||
                        buildFallbackPromptPayQr(
                          group.sellerName,
                          group.amount
                        );

                      return (
                        <View
                          key={`qr-shop-${group.sellerId}`}
                          style={styles.shopQrItem}
                        >
                          <Text style={styles.shopQrName}>
                            ร้านค้า: {group.sellerName}
                          </Text>
                          <Text style={styles.shopQrAmount}>
                            ยอดโอน: ฿{group.amount.toLocaleString()}
                          </Text>

                          <View style={styles.qrImageFrame}>
                            <Image
                              source={{ uri: qrSrc }}
                              style={styles.qrCodeImage}
                              resizeMode="contain"
                            />
                          </View>

                          <Text style={styles.qrSourceTag}>
                            {info?.isCustomShopQr
                              ? '✓ QR Code ของร้านค้าโดยตรง'
                              : 'QR PromptPay อัตโนมัติของระบบ'}
                          </Text>
                        </View>
                      );
                    })
                  )}

                  <Text style={styles.qrInstruction}>
                    กรุณาสแกนจ่ายตามยอดด้านบน แล้วกดปุ่มยืนยันการสั่งซื้อด้านล่าง
                  </Text>
                </View>
              ) : null}

              <View style={styles.summaryBox}>
                <Text style={styles.summaryText}>
                  จำนวนสินค้า: {totalItems} ชิ้น
                </Text>
                <Text style={styles.summaryTotal}>
                  ยอดชำระสุทธิ: ฿{totalPrice.toLocaleString()}
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.confirmBtn,
                  submitting && styles.confirmBtnDisabled,
                ]}
                onPress={handleConfirmOrder}
                disabled={submitting}
              >
                <Text style={styles.confirmBtnText}>
                  {submitting
                    ? 'กำลังบันทึกคำสั่งซื้อ...'
                    : paymentMethod === 'โอนเงิน / QR PromptPay'
                      ? 'โอนเงินแล้ว • ยืนยันการสั่งซื้อ'
                      : 'ยืนยันการสั่งซื้อ'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#0F146D' },
  clearText: { fontSize: 13, color: '#D32F2F', fontWeight: '600' },
  emptyBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#444', marginTop: 12 },
  emptySub: { fontSize: 14, color: '#888', textAlign: 'center', marginTop: 6 },
  listContent: { padding: 12, paddingBottom: 24 },
  itemCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  itemImage: {
    width: 84,
    height: 84,
    borderRadius: 8,
    backgroundColor: '#F0F0F0',
  },
  itemInfo: { flex: 1, marginLeft: 12, justifyContent: 'space-between' },
  itemName: { fontSize: 15, fontWeight: '600', color: '#222' },
  sellerText: { fontSize: 12, color: '#777', marginTop: 2 },
  itemPrice: { fontSize: 16, fontWeight: '700', color: '#F57224', marginTop: 4 },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  qtyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    backgroundColor: '#FAFAFA',
  },
  qtyBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  qtyBtnDisabled: { opacity: 0.4 },
  qtyText: {
    paddingHorizontal: 10,
    fontSize: 14,
    fontWeight: '700',
    color: '#222',
  },
  deleteBtn: { padding: 6 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  totalLabel: { fontSize: 12, color: '#666' },
  totalValue: { fontSize: 20, fontWeight: '800', color: '#F57224' },
  checkoutBtn: {
    backgroundColor: '#F57224',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 10,
  },
  checkoutBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F146D' },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#444',
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: '#FAFAFA',
  },
  textArea: { height: 76, textAlignVertical: 'top' },
  paymentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  paymentChip: {
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FAFAFA',
  },
  paymentChipActive: {
    borderColor: '#F57224',
    backgroundColor: '#FFF3EC',
  },
  paymentChipText: { fontSize: 13, color: '#555' },
  paymentChipTextActive: { color: '#F57224', fontWeight: '700' },
  qrPaymentCard: {
    marginTop: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#0F146D',
    backgroundColor: '#F8F9FF',
    overflow: 'hidden',
  },
  qrBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F146D',
    paddingVertical: 8,
    gap: 6,
  },
  qrBannerHeaderText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  qrLoadingBox: {
    padding: 24,
    alignItems: 'center',
  },
  qrLoadingText: {
    fontSize: 12,
    color: '#555',
    marginTop: 6,
  },
  shopQrItem: {
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E8FF',
  },
  shopQrName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#222222',
  },
  shopQrAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F57224',
    marginTop: 2,
    marginBottom: 10,
  },
  qrImageFrame: {
    width: 190,
    height: 190,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: '#DDDDDD',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrCodeImage: {
    width: 172,
    height: 172,
  },
  qrSourceTag: {
    fontSize: 11,
    color: '#2E7D32',
    fontWeight: '600',
    marginTop: 8,
  },
  qrInstruction: {
    fontSize: 12,
    color: '#555555',
    textAlign: 'center',
    padding: 10,
  },
  summaryBox: {
    backgroundColor: '#F5F6FA',
    padding: 12,
    borderRadius: 10,
    marginTop: 14,
  },
  summaryText: { fontSize: 13, color: '#555' },
  summaryTotal: {
    fontSize: 17,
    fontWeight: '800',
    color: '#F57224',
    marginTop: 4,
  },
  confirmBtn: {
    backgroundColor: '#F57224',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 12,
  },
  confirmBtnDisabled: { opacity: 0.6 },
  confirmBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});