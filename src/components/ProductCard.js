import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import SafeImage from './SafeImage';

export default function ProductCard({ product, onPress }) {
  const price = Number(product?.price || 0).toLocaleString('th-TH');
  const stock = Number(product?.stock ?? 0);
  const isOutOfStock = stock <= 0;
  const isLowStock = stock > 0 && stock <= 5;

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={onPress}
    >
      <View style={styles.imageContainer}>
        <SafeImage
          source={product?.imageUrl}
          style={[styles.image, isOutOfStock && styles.imageDimmed]}
        />

        {isOutOfStock ? (
          <View style={styles.outOfStockOverlay}>
            <View style={styles.outOfStockBadge}>
              <Text style={styles.outOfStockText}>สินค้าหมด</Text>
            </View>
          </View>
        ) : isLowStock ? (
          <View style={styles.lowStockBadge}>
            <Text style={styles.lowStockText}>เหลือน้อย {stock} ชิ้น</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.info}>
        <Text style={styles.categoryTag} numberOfLines={1}>
          {product?.category || 'ทั่วไป'}
        </Text>
        <Text style={styles.title} numberOfLines={2}>
          {product?.name || 'สินค้า'}
        </Text>
        <Text style={[styles.price, isOutOfStock && styles.priceOut]}>
          ฿{price}
        </Text>
        <View style={styles.metaRow}>
          <Ionicons name="star" size={12} color="#FFC107" />
          <Text style={styles.rating}>
            {product?.rating ? Number(product.rating).toFixed(1) : '5.0'}
          </Text>
          <Text style={styles.sold}>ขายแล้ว {product?.sold || 0}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 150,
    backgroundColor: '#F5F5F5',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageDimmed: {
    opacity: 0.5,
  },
  outOfStockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  outOfStockBadge: {
    backgroundColor: '#D32F2F',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  outOfStockText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  lowStockBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#FF6F00',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  lowStockText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  info: {
    padding: 10,
  },
  categoryTag: {
    fontSize: 10,
    color: '#0F146D',
    fontWeight: '600',
    marginBottom: 3,
  },
  title: {
    fontSize: 13,
    color: '#222222',
    fontWeight: '600',
    marginBottom: 6,
    minHeight: 36,
    lineHeight: 18,
  },
  price: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F57224',
    marginBottom: 6,
  },
  priceOut: {
    color: '#999999',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rating: {
    fontSize: 11,
    color: '#555555',
    marginLeft: 3,
    marginRight: 8,
    fontWeight: '600',
  },
  sold: {
    fontSize: 11,
    color: '#888888',
  },
});
