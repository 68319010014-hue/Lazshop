import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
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
import LoadingOverlay from '../../components/LoadingOverlay';
import SafeImage from '../../components/SafeImage';
import { useShop } from '../../context/ShopContext';
import {
  createSellerProduct,
  DEFAULT_PRODUCT_IMAGE,
  getRandomSampleImages,
  PRODUCT_CATEGORIES,
  subscribeSellerProducts,
  updateSellerProduct,
} from '../../services/productService';
import { validateSellerProductForm } from '../../utils/validation';

function parseGalleryUrls(text) {
  return (text || '')
    .split(/[\n,]+/)
    .map((url) => url.trim())
    .filter(Boolean);
}

// ย่อขนาดรูปภาพให้เล็กพอดี (กว้างไม่เกิน 600px) เพื่อให้บันทึกขึ้น Firestore และแสดงฝั่งผู้ซื้อได้ 100%
async function compressImageAsset(asset) {
  if (!asset) return null;

  try {
    const ImageManipulator = require('expo-image-manipulator');
    if (ImageManipulator?.manipulateAsync && asset.uri) {
      const manipulated = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: 600 } }],
        {
          compress: 0.5,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        }
      );
      if (manipulated?.base64) {
        return `data:image/jpeg;base64,${manipulated.base64}`;
      }
    }
  } catch {
    // หากไม่มี expo-image-manipulator ให้ใช้ base64 จาก ImagePicker แทน
  }

  if (asset.base64) {
    // ป้องกันไฟล์ใหญ่เกินขีดจำกัด Firestore (~700KB)
    if (asset.base64.length > 700000) {
      return null;
    }
    return `data:image/jpeg;base64,${asset.base64}`;
  }

  return asset.uri || null;
}

export default function SellerProductsScreen() {
  const { user, userRole, refreshProducts } = useShop();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [category, setCategory] = useState(PRODUCT_CATEGORIES[0]);

  const [pickedImages, setPickedImages] = useState([]);
  const [imageUrl, setImageUrl] = useState('');
  const [galleryText, setGalleryText] = useState('');
  const [formErrors, setFormErrors] = useState({});

  const isSeller = userRole === 'seller';

  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const fallbackTimer = setTimeout(() => {
      if (isMounted) setLoading(false);
    }, 2500);

    const unsubscribe = subscribeSellerProducts(
      user.uid,
      (list) => {
        if (!isMounted) return;
        clearTimeout(fallbackTimer);
        setProducts(list);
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
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.uid]);

  const openAddModal = () => {
    if (!isSeller) {
      Alert.alert(
        'ไม่มีสิทธิ์เพิ่มสินค้า',
        'เฉพาะบัญชีผู้ขาย (Seller) เท่านั้นที่สามารถลงขายสินค้าได้'
      );
      return;
    }
    setEditingProduct(null);
    setName('');
    setDescription('');
    setPrice('');
    setStock('');
    setCategory(PRODUCT_CATEGORIES[0]);
    setPickedImages([]);
    setImageUrl('');
    setGalleryText('');
    setFormErrors({});
    setModalVisible(true);
  };

  const openEditModal = (product) => {
    if (!isSeller) return;
    setEditingProduct(product);
    setName(product.name || '');
    setDescription(product.description || '');
    setPrice(String(product.price ?? ''));
    setStock(String(product.stock ?? ''));
    setCategory(product.category || PRODUCT_CATEGORIES[0]);

    const allExisting = Array.isArray(product.images)
      ? product.images.filter(Boolean)
      : product.imageUrl
        ? [product.imageUrl]
        : [];

    const localOrData = allExisting.filter(
      (u) => u.startsWith('data:image') || u.startsWith('file://')
    );
    const webUrls = allExisting.filter(
      (u) => !u.startsWith('data:image') && !u.startsWith('file://')
    );

    setPickedImages(localOrData);
    setImageUrl(webUrls[0] || '');
    setGalleryText(webUrls.slice(1).join('\n'));
    setFormErrors({});
    setModalVisible(true);
  };

  const handlePickFromGallery = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'ต้องการสิทธิ์เข้าถึงคลังรูปภาพ',
          'กรุณาอนุญาตให้แอปเข้าถึงรูปภาพในการตั้งค่าของอุปกรณ์'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 3,
        quality: 0.2,
        base64: true,
      });

      if (result.canceled || !Array.isArray(result.assets)) return;

      const compressedList = [];
      let skippedLarge = false;

      for (const asset of result.assets) {
        const processed = await compressImageAsset(asset);
        if (processed) {
          compressedList.push(processed);
        } else {
          skippedLarge = true;
        }
      }

      if (skippedLarge) {
        Alert.alert(
          'รูปภาพบางรูปมีขนาดใหญ่เกินไป',
          'ระบบข้ามรูปที่มีความละเอียดสูงเกินขนาด กรุณาเลือกรูปที่ขนาดเล็กลงหรือใช้ปุ่มสุ่มรูปตัวอย่าง'
        );
      }

      if (compressedList.length > 0) {
        setPickedImages((prev) => [...prev, ...compressedList].slice(0, 3));
      }
    } catch {
      Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถเปิดคลังรูปภาพได้ กรุณาลองใหม่');
    }
  };

  const handleRemovePickedImage = (indexToRemove) => {
    setPickedImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleRandomSampleImages = () => {
    const sample = getRandomSampleImages(category);
    setImageUrl(sample.imageUrl);
    setGalleryText(sample.images.slice(1).join('\n'));
  };

  const previewCombinedImages = useMemo(() => {
    const urls = [imageUrl.trim(), ...parseGalleryUrls(galleryText)].filter(
      Boolean
    );
    return [...pickedImages, ...urls].filter(
      (u, idx, arr) => arr.indexOf(u) === idx
    );
  }, [pickedImages, imageUrl, galleryText]);

  const handleSave = async () => {
    if (saving) return;
    if (!isSeller) {
      Alert.alert('ไม่อนุญาต', 'เฉพาะผู้ขายเท่านั้นที่สามารถบันทึกสินค้าได้');
      return;
    }

    const validation = validateSellerProductForm({ name, price, stock });
    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }

    setFormErrors({});
    setSaving(true);

    try {
      const allImages =
        previewCombinedImages.length > 0
          ? previewCombinedImages
          : [DEFAULT_PRODUCT_IMAGE];
      const safeMainImage = allImages[0];

      // รอให้ฐานข้อมูล Firestore บันทึกเสร็จจริง เพื่อให้สินค้าไปขึ้นหน้าผู้ซื้อทันที
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('TIMEOUT')), 15000)
      );

      if (editingProduct) {
        await Promise.race([
          updateSellerProduct(editingProduct.id, {
            name,
            description,
            price: Number(price),
            stock: Number(stock),
            category,
            imageUrl: safeMainImage,
            images: allImages,
          }),
          timeoutPromise,
        ]);
        setSaving(false);
        setModalVisible(false);
        refreshProducts();
        Alert.alert('สำเร็จ', 'อัปเดตข้อมูลสินค้าเรียบร้อยแล้ว');
      } else {
        await Promise.race([
          createSellerProduct(
            user.uid,
            {
              sellerName: user?.displayName || 'ร้านค้า LazShop',
              name,
              description,
              price: Number(price),
              stock: Number(stock),
              category,
              imageUrl: safeMainImage,
              images: allImages,
            },
            userRole
          ),
          timeoutPromise,
        ]);
        setSaving(false);
        setModalVisible(false);
        refreshProducts();
        Alert.alert(
          'ลงขายสินค้าสำเร็จ',
          'สินค้าและรูปภาพถูกส่งไปยังหน้าผู้ซื้อเรียบร้อยแล้ว'
        );
      }
    } catch (err) {
      setSaving(false);
      Alert.alert(
        'บันทึกไม่สำเร็จ',
        err?.message === 'TIMEOUT'
          ? 'การอัปโหลดรูปใช้เวลานานเกินไป กรุณาลดจำนวนรูปภาพแล้วลองใหม่'
          : 'ไม่สามารถบันทึกข้อมูลสินค้าขึ้นระบบได้ กรุณาลองใหม่อีกครั้ง'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>จัดการสินค้า (ผู้ขาย)</Text>
          <Text style={styles.headerSubtitle}>
            สินค้าในร้านของคุณ ({products.length} รายการ)
          </Text>
        </View>
        {isSeller ? (
          <TouchableOpacity
            style={styles.addButton}
            onPress={openAddModal}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
            <Text style={styles.addButtonText}>เพิ่มสินค้า</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#F57224" />
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const itemStock = Number(item.stock ?? 0);
            const galleryCount = Array.isArray(item.images)
              ? item.images.length
              : 1;
            return (
              <View style={styles.productCard}>
                <SafeImage
                  source={item.imageUrl}
                  style={styles.productImage}
                />
                <View style={styles.productInfo}>
                  <Text style={styles.categoryText}>
                    {item.category} • {galleryCount} รูป
                  </Text>
                  <Text style={styles.productName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.productPrice}>
                    ฿{Number(item.price || 0).toLocaleString('th-TH')}
                  </Text>
                  <Text
                    style={[
                      styles.stockText,
                      itemStock <= 0
                        ? styles.stockOut
                        : itemStock <= 5
                          ? styles.stockLow
                          : styles.stockOk,
                    ]}
                  >
                    {itemStock <= 0
                      ? 'สินค้าหมด (0)'
                      : `คงเหลือ ${itemStock} ชิ้น`}
                  </Text>
                </View>

                {/* ผู้ขายแก้ไขสินค้าได้เท่านั้น การลบถาวรสงวนสิทธิ์เฉพาะแอดมิน */}
                <View style={styles.actionsCol}>
                  <TouchableOpacity
                    style={styles.editIconBtn}
                    onPress={() => openEditModal(item)}
                  >
                    <Ionicons name="create-outline" size={18} color="#0F146D" />
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="cube-outline" size={56} color="#CCCCCC" />
              <Text style={styles.emptyTitle}>ยังไม่มีสินค้าในร้านของคุณ</Text>
              <Text style={styles.emptySubtitle}>
                กดปุ่ม &quot;เพิ่มสินค้า&quot; ด้านบนเพื่อเริ่มลงขายสินค้าชิ้นแรก
              </Text>
            </View>
          }
        />
      )}

      {/* Add / Edit Product Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (!saving) setModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingProduct ? 'แก้ไขข้อมูลสินค้า' : 'เพิ่มสินค้าใหม่'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  if (!saving) setModalVisible(false);
                }}
              >
                <Ionicons name="close" size={24} color="#555555" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>ชื่อสินค้า *</Text>
              <TextInput
                style={[styles.input, formErrors.name && styles.inputError]}
                placeholder="เช่น หูฟังไร้สาย Bluetooth"
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  if (formErrors.name)
                    setFormErrors((prev) => ({ ...prev, name: null }));
                }}
              />
              {formErrors.name ? (
                <Text style={styles.errorText}>{formErrors.name}</Text>
              ) : null}

              <View style={styles.rowInputs}>
                <View style={styles.halfInput}>
                  <Text style={styles.label}>ราคา (บาท) *</Text>
                  <TextInput
                    style={[
                      styles.input,
                      formErrors.price && styles.inputError,
                    ]}
                    placeholder="เช่น 590"
                    keyboardType="numeric"
                    value={price}
                    onChangeText={(t) => {
                      setPrice(t);
                      if (formErrors.price)
                        setFormErrors((prev) => ({ ...prev, price: null }));
                    }}
                  />
                  {formErrors.price ? (
                    <Text style={styles.errorText}>{formErrors.price}</Text>
                  ) : null}
                </View>

                <View style={styles.halfInput}>
                  <Text style={styles.label}>จำนวนสต็อก *</Text>
                  <TextInput
                    style={[
                      styles.input,
                      formErrors.stock && styles.inputError,
                    ]}
                    placeholder="เช่น 10"
                    keyboardType="number-pad"
                    value={stock}
                    onChangeText={(t) => {
                      setStock(t);
                      if (formErrors.stock)
                        setFormErrors((prev) => ({ ...prev, stock: null }));
                    }}
                  />
                  {formErrors.stock ? (
                    <Text style={styles.errorText}>{formErrors.stock}</Text>
                  ) : null}
                </View>
              </View>

              <Text style={styles.label}>หมวดหมู่</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.catScroll}
              >
                {PRODUCT_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catChip, active && styles.catChipActive]}
                      onPress={() => setCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          active && styles.catChipTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.label}>รูปภาพสินค้า (สูงสุด 3 รูป)</Text>
              <View style={styles.imageActionRow}>
                <TouchableOpacity
                  style={styles.galleryPickerBtn}
                  onPress={handlePickFromGallery}
                  activeOpacity={0.85}
                >
                  <Ionicons name="images" size={16} color="#FFFFFF" />
                  <Text style={styles.galleryPickerText}>
                    เลือกจากคลังรูป
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.randomBtn}
                  onPress={handleRandomSampleImages}
                  activeOpacity={0.8}
                >
                  <Ionicons name="shuffle" size={15} color="#0F146D" />
                  <Text style={styles.randomBtnText}>สุ่มรูปตัวอย่าง</Text>
                </TouchableOpacity>
              </View>

              {pickedImages.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.previewStrip}
                >
                  {pickedImages.map((uri, idx) => (
                    <View key={`picked-${idx}`} style={styles.thumbWrapper}>
                      <Image source={{ uri }} style={styles.thumbImage} />
                      {idx === 0 ? (
                        <View style={styles.coverBadge}>
                          <Text style={styles.coverBadgeText}>ปก</Text>
                        </View>
                      ) : null}
                      <TouchableOpacity
                        style={styles.removeThumbBtn}
                        onPress={() => handleRemovePickedImage(idx)}
                      >
                        <Ionicons name="close-circle" size={20} color="#D32F2F" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              ) : null}

              <Text style={styles.subHintText}>
                หรือวางลิงก์รูปภาพเพิ่มเติม (ถ้ามี):
              </Text>
              <TextInput
                style={styles.input}
                placeholder="ลิงก์รูปภาพหลัก (https://...)"
                autoCapitalize="none"
                value={imageUrl}
                onChangeText={setImageUrl}
              />

              <TextInput
                style={[styles.input, styles.textArea, { marginTop: 8 }]}
                placeholder="ลิงก์รูปเพิ่มเติมหลายมุมมอง (1 ลิงก์ต่อ 1 บรรทัด)"
                autoCapitalize="none"
                multiline
                numberOfLines={2}
                value={galleryText}
                onChangeText={setGalleryText}
              />

              <Text style={styles.label}>รายละเอียดสินค้า</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="อธิบายจุดเด่นและคุณสมบัติสินค้า..."
                multiline
                numberOfLines={3}
                value={description}
                onChangeText={setDescription}
              />

              <TouchableOpacity
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={saving}
                activeOpacity={0.85}
              >
                {saving ? (
                  <View style={styles.savingRow}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={[styles.saveButtonText, { marginLeft: 8 }]}>
                      กำลังอัปโหลดสินค้า...
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.saveButtonText}>
                    {editingProduct ? 'บันทึกการแก้ไข' : 'บันทึกสินค้าใหม่'}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F57224',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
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
  productCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  productImage: {
    width: 76,
    height: 76,
    borderRadius: 8,
  },
  productInfo: {
    flex: 1,
    marginLeft: 12,
  },
  categoryText: {
    fontSize: 11,
    color: '#0F146D',
    fontWeight: '600',
  },
  productName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#222222',
    marginTop: 2,
  },
  productPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F57224',
    marginTop: 4,
  },
  stockText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  stockOk: { color: '#2E7D32' },
  stockLow: { color: '#FF6F00' },
  stockOut: { color: '#D32F2F' },
  actionsCol: {
    justifyContent: 'center',
    marginLeft: 8,
  },
  editIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#EEF0FF',
    justifyContent: 'center',
    alignItems: 'center',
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
  },
  modalBackdrop: {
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
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F146D',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#444444',
    marginTop: 10,
    marginBottom: 6,
  },
  subHintText: {
    fontSize: 12,
    color: '#777777',
    marginTop: 8,
    marginBottom: 6,
  },
  imageActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  galleryPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F146D',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  galleryPickerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    marginLeft: 6,
  },
  randomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF0FF',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
  },
  randomBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F146D',
    marginLeft: 5,
  },
  previewStrip: {
    marginVertical: 6,
  },
  thumbWrapper: {
    position: 'relative',
    marginRight: 10,
    paddingTop: 6,
    paddingRight: 6,
  },
  thumbImage: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: '#F0F0F0',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  coverBadge: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: '#F57224',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  coverBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  removeThumbBtn: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    color: '#222222',
  },
  inputError: {
    borderColor: '#D32F2F',
    backgroundColor: '#FFF8F8',
  },
  textArea: {
    height: 72,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  errorText: {
    color: '#D32F2F',
    fontSize: 12,
    marginTop: 4,
  },
  rowInputs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfInput: {
    width: '48.5%',
  },
  catScroll: {
    marginBottom: 4,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F2F3F7',
    marginRight: 8,
  },
  catChipActive: {
    backgroundColor: '#F57224',
  },
  catChipText: {
    fontSize: 12,
    color: '#555555',
    fontWeight: '600',
  },
  catChipTextActive: {
    color: '#FFFFFF',
  },
  saveButton: {
    backgroundColor: '#F57224',
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 12,
  },
  saveButtonDisabled: {
    opacity: 0.75,
  },
  savingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});