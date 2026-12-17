import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SafeImage from '../components/SafeImage';
import { useShop } from '../context/ShopContext';
import { normalizeProductImages } from '../services/productService';

export default function ProductDetailScreen({ product, onBack }) {
  const { addToCart } = useShop();
  const { width } = useWindowDimensions();
  const carouselRef = useRef(null);
  const [quantity, setQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [zoomVisible, setZoomVisible] = useState(false);

  const normalizedProduct = useMemo(
    () => normalizeProductImages(product),
    [product]
  );

  if (!normalizedProduct) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <Text>ไม่พบข้อมูลสินค้า</Text>
          <TouchableOpacity onPress={onBack} style={styles.backFallback}>
            <Text style={styles.backFallbackText}>กลับหน้าแรก</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const galleryImages = normalizedProduct.images || [
    normalizedProduct.imageUrl,
  ];
  const stock = Number(normalizedProduct.stock ?? 0);
  const isOutOfStock = stock <= 0;
  const isLowStock = stock > 0 && stock <= 5;
  const price = Number(normalizedProduct.price || 0).toLocaleString('th-TH');

  const handleSelectThumbnail = (index) => {
    setActiveImageIndex(index);
    carouselRef.current?.scrollTo({ x: index * width, animated: true });
  };

  const handleCarouselScroll = (event) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / width);
    if (index >= 0 && index < galleryImages.length) {
      setActiveImageIndex(index);
    }
  };

  const handleDecrease = () => {
    setQuantity((prev) => Math.max(1, prev - 1));
  };

  const handleIncrease = () => {
    setQuantity((prev) => Math.min(stock, prev + 1));
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    const result = addToCart(normalizedProduct, quantity);
    if (result.success) {
      Alert.alert(
        'เพิ่มลงตะกร้าแล้ว',
        `เพิ่ม "${normalizedProduct.name}" จำนวน ${quantity} ชิ้น ลงในตะกร้าสินค้าเรียบร้อย`
      );
    } else {
      Alert.alert('ไม่สามารถเพิ่มสินค้าได้', result.message);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onBack}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={22} color="#0F146D" />
        </TouchableOpacity>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          รายละเอียดสินค้า
        </Text>
        <View style={styles.topBarSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Product Image Carousel */}
        <View style={styles.carouselWrapper}>
          <ScrollView
            ref={carouselRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleCarouselScroll}
          >
            {galleryImages.map((imgUrl, idx) => (
              <TouchableOpacity
                key={`${imgUrl}-${idx}`}
                activeOpacity={0.95}
                onPress={() => setZoomVisible(true)}
                style={{ width, height: 310 }}
              >
                <SafeImage source={imgUrl} style={styles.carouselImage} />
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.counterBadge}>
            <Text style={styles.counterText}>
              {activeImageIndex + 1}/{galleryImages.length}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.zoomHintBadge}
            onPress={() => setZoomVisible(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="expand-outline" size={14} color="#FFFFFF" />
            <Text style={styles.zoomHintText}>ขยายรูป</Text>
          </TouchableOpacity>
        </View>

        {/* Thumbnails Strip */}
        <View style={styles.thumbnailStrip}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbnailScroll}
          >
            {galleryImages.map((imgUrl, idx) => {
              const isActive = idx === activeImageIndex;
              return (
                <TouchableOpacity
                  key={`thumb-${idx}`}
                  onPress={() => handleSelectThumbnail(idx)}
                  style={[
                    styles.thumbItem,
                    isActive && styles.thumbItemActive,
                  ]}
                  activeOpacity={0.8}
                >
                  <SafeImage source={imgUrl} style={styles.thumbImage} />
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Main Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.badgeRow}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText}>
                {normalizedProduct.category}
              </Text>
            </View>

            {isOutOfStock ? (
              <View style={[styles.stockBadge, styles.stockBadgeOut]}>
                <Text style={styles.stockBadgeText}>สินค้าหมด</Text>
              </View>
            ) : isLowStock ? (
              <View style={[styles.stockBadge, styles.stockBadgeLow]}>
                <Text style={styles.stockBadgeText}>
                  เหลือน้อย {stock} ชิ้น
                </Text>
              </View>
            ) : (
              <View style={[styles.stockBadge, styles.stockBadgeOk]}>
                <Text style={styles.stockBadgeText}>
                  คงเหลือ {stock} ชิ้น
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.price}>฿{price}</Text>
          <Text style={styles.name}>{normalizedProduct.name}</Text>

          <View style={styles.ratingRow}>
            <Ionicons name="star" size={16} color="#FFC107" />
            <Text style={styles.ratingText}>
              {normalizedProduct.rating
                ? Number(normalizedProduct.rating).toFixed(1)
                : '5.0'}
            </Text>
            <Text style={styles.divider}>|</Text>
            <Text style={styles.soldText}>
              ขายแล้ว {normalizedProduct.sold || 0} ชิ้น
            </Text>
          </View>
        </View>

        {/* Description Card */}
        <View style={styles.detailCard}>
          <Text style={styles.sectionTitle}>รายละเอียดสินค้า</Text>
          <Text style={styles.description}>
            {normalizedProduct.description}
          </Text>
        </View>

        {/* Quantity Card */}
        {!isOutOfStock ? (
          <View style={styles.quantityCard}>
            <Text style={styles.sectionTitle}>จำนวนที่ต้องการ</Text>
            <View style={styles.stepper}>
              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={handleDecrease}
              >
                <Ionicons name="remove" size={18} color="#333333" />
              </TouchableOpacity>
              <Text style={styles.quantityValue}>{quantity}</Text>
              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={handleIncrease}
              >
                <Ionicons name="add" size={18} color="#333333" />
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom Action Bar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[
            styles.addToCartButton,
            isOutOfStock && styles.addToCartDisabled,
          ]}
          disabled={isOutOfStock}
          onPress={handleAddToCart}
          activeOpacity={0.85}
        >
          <Ionicons
            name={isOutOfStock ? 'close-circle-outline' : 'cart-outline'}
            size={20}
            color="#FFFFFF"
          />
          <Text style={styles.addToCartText}>
            {isOutOfStock ? 'สินค้าหมด' : 'เพิ่มลงตะกร้า'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Fullscreen Image Zoom Modal */}
      <Modal
        visible={zoomVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomVisible(false)}
      >
        <View style={styles.zoomBackdrop}>
          <SafeAreaView style={styles.zoomSafe}>
            <View style={styles.zoomHeader}>
              <Text style={styles.zoomCounter}>
                รูปที่ {activeImageIndex + 1} / {galleryImages.length}
              </Text>
              <TouchableOpacity
                style={styles.zoomCloseBtn}
                onPress={() => setZoomVisible(false)}
              >
                <Ionicons name="close" size={26} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentOffset={{ x: activeImageIndex * width, y: 0 }}
              onMomentumScrollEnd={handleCarouselScroll}
            >
              {galleryImages.map((imgUrl, idx) => (
                <View
                  key={`zoom-${idx}`}
                  style={[styles.zoomSlide, { width }]}
                >
                  <SafeImage
                    source={imgUrl}
                    style={styles.zoomImage}
                    resizeMode="contain"
                  />
                </View>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backFallback: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#F57224',
    borderRadius: 8,
  },
  backFallbackText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F2F3F7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBarTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F146D',
  },
  topBarSpacer: {
    width: 36,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  carouselWrapper: {
    position: 'relative',
    backgroundColor: '#FFFFFF',
  },
  carouselImage: {
    width: '100%',
    height: '100%',
  },
  counterBadge: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  counterText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  zoomHintBadge: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    backgroundColor: 'rgba(15, 20, 109, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  zoomHintText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },
  thumbnailStrip: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  thumbnailScroll: {
    paddingHorizontal: 14,
    gap: 8,
  },
  thumbItem: {
    width: 60,
    height: 60,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  thumbItemActive: {
    borderColor: '#F57224',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginTop: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  categoryBadge: {
    backgroundColor: '#EEF0FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  categoryBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F146D',
  },
  stockBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  stockBadgeOk: {
    backgroundColor: '#E8F5E9',
  },
  stockBadgeLow: {
    backgroundColor: '#FF6F00',
  },
  stockBadgeOut: {
    backgroundColor: '#D32F2F',
  },
  stockBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  price: {
    fontSize: 26,
    fontWeight: '800',
    color: '#F57224',
    marginBottom: 6,
  },
  name: {
    fontSize: 18,
    fontWeight: '700',
    color: '#222222',
    lineHeight: 24,
    marginBottom: 10,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333333',
    marginLeft: 4,
  },
  divider: {
    marginHorizontal: 10,
    color: '#CCCCCC',
  },
  soldText: {
    fontSize: 13,
    color: '#666666',
  },
  detailCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F146D',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#444444',
    lineHeight: 22,
  },
  quantityCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DDDDDD',
    borderRadius: 8,
  },
  stepperBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityValue: {
    minWidth: 36,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    color: '#222222',
  },
  bottomBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  addToCartButton: {
    backgroundColor: '#F57224',
    height: 48,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addToCartDisabled: {
    backgroundColor: '#BDBDBD',
  },
  addToCartText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 8,
  },
  zoomBackdrop: {
    flex: 1,
    backgroundColor: '#000000',
  },
  zoomSafe: {
    flex: 1,
  },
  zoomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  zoomCounter: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  zoomCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomSlide: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomImage: {
    width: '100%',
    height: '80%',
    backgroundColor: '#000000',
  },
});
