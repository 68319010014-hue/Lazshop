import { Ionicons } from '@expo/vector-icons';
import {
    addDoc,
    collection,
    doc,
    onSnapshot,
    serverTimestamp,
    updateDoc,
} from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { db } from '../config/firebase';
import { useShop } from '../context/ShopContext';

export default function ProductReviewsSection({ productId, productName }) {
    const { user, userRole } = useShop();
    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!productId) return;
        const reviewsRef = collection(db, 'products', productId, 'reviews');

        const unsubscribe = onSnapshot(
            reviewsRef,
            (snapshot) => {
                const list = snapshot.docs.map((d) => ({
                    id: d.id,
                    ...d.data(),
                }));
                list.sort(
                    (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
                );
                setReviews(list);
                setLoading(false);
            },
            () => {
                setLoading(false);
            }
        );

        return () => {
            if (typeof unsubscribe === 'function') unsubscribe();
        };
    }, [productId]);

    const handleSubmitReview = async () => {
        if (!user?.uid) {
            Alert.alert('กรุณาเข้าสู่ระบบ', 'กรุณาเข้าสู่ระบบก่อนเขียนรีวิวสินค้า');
            return;
        }
        if (!comment.trim()) {
            Alert.alert('ข้อมูลไม่ครบ', 'กรุณาพิมพ์ความคิดเห็นเกี่ยวกับสินค้า');
            return;
        }

        setSubmitting(true);
        try {
            const reviewsRef = collection(db, 'products', productId, 'reviews');
            await addDoc(reviewsRef, {
                userId: user.uid,
                userName: user.displayName || user.email?.split('@')[0] || 'ลูกค้า LazShop',
                userRole: userRole || 'buyer',
                rating: Number(rating),
                comment: comment.trim(),
                productName: productName || '',
                createdAt: serverTimestamp(),
            });

            // คำนวณคะแนนเฉลี่ยใหม่และอัปเดตกลับไปที่สินค้า
            const totalScore =
                reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) +
                Number(rating);
            const newCount = reviews.length + 1;
            const newAvg = Number((totalScore / newCount).toFixed(1));

            await updateDoc(doc(db, 'products', productId), {
                rating: newAvg,
                reviewCount: newCount,
            }).catch(() => { });

            setComment('');
            setRating(5);
            Alert.alert('ขอบคุณสำหรับรีวิว', 'บันทึกรีวิวสินค้าของคุณเรียบร้อยแล้ว');
        } catch {
            Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถส่งรีวิวได้ กรุณาลองใหม่อีกครั้ง');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.sectionTitle}>
                รีวิวจากผู้ใช้งาน ({reviews.length})
            </Text>

            {/* กล่องเขียนรีวิว */}
            <View style={styles.writeBox}>
                <Text style={styles.writeLabel}>ให้คะแนนสินค้านี้:</Text>
                <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                        <TouchableOpacity
                            key={star}
                            onPress={() => setRating(star)}
                            style={styles.starBtn}
                        >
                            <Ionicons
                                name={star <= rating ? 'star' : 'star-outline'}
                                size={26}
                                color="#F59E0B"
                            />
                        </TouchableOpacity>
                    ))}
                    <Text style={styles.ratingText}>{rating} / 5 ดาว</Text>
                </View>

                <TextInput
                    style={styles.commentInput}
                    placeholder="เขียนรีวิวประสบการณ์ใช้งานสินค้านี้..."
                    placeholderTextColor="#999999"
                    multiline
                    value={comment}
                    onChangeText={setComment}
                />

                <TouchableOpacity
                    style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
                    onPress={handleSubmitReview}
                    disabled={submitting}
                >
                    {submitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                        <Text style={styles.submitBtnText}>ส่งรีวิวสินค้า</Text>
                    )}
                </TouchableOpacity>
            </View>

            {/* รายการรีวิว */}
            {loading ? (
                <ActivityIndicator
                    size="small"
                    color="#F57224"
                    style={{ marginVertical: 16 }}
                />
            ) : reviews.length === 0 ? (
                <Text style={styles.emptyText}>
                    ยังไม่มีรีวิวสำหรับสินค้านี้ เป็นคนแรกที่เขียนรีวิวเลย!
                </Text>
            ) : (
                reviews.map((rev) => (
                    <View key={rev.id} style={styles.reviewCard}>
                        <View style={styles.reviewHeader}>
                            <Text style={styles.reviewerName}>{rev.userName}</Text>
                            <View style={styles.miniStars}>
                                {[1, 2, 3, 4, 5].map((s) => (
                                    <Ionicons
                                        key={s}
                                        name={s <= (rev.rating || 5) ? 'star' : 'star-outline'}
                                        size={13}
                                        color="#F59E0B"
                                    />
                                ))}
                            </View>
                        </View>
                        <Text style={styles.reviewComment}>{rev.comment}</Text>
                    </View>
                ))
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#FFFFFF',
        padding: 16,
        marginTop: 10,
        borderRadius: 12,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '800',
        color: '#222222',
        marginBottom: 12,
    },
    writeBox: {
        backgroundColor: '#F9FAFB',
        borderRadius: 10,
        padding: 12,
        borderWidth: 1,
        borderColor: '#E5E7EB',
        marginBottom: 14,
    },
    writeLabel: { fontSize: 13, fontWeight: '700', color: '#444444' },
    starsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: 8,
    },
    starBtn: { marginRight: 4 },
    ratingText: {
        marginLeft: 8,
        fontSize: 13,
        fontWeight: '700',
        color: '#D97706',
    },
    commentInput: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#D1D5DB',
        borderRadius: 8,
        padding: 10,
        minHeight: 70,
        fontSize: 13,
        color: '#222222',
        textAlignVertical: 'top',
    },
    submitBtn: {
        backgroundColor: '#F57224',
        paddingVertical: 10,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 10,
    },
    submitBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
    emptyText: {
        textAlign: 'center',
        fontSize: 13,
        color: '#888888',
        paddingVertical: 16,
    },
    reviewCard: {
        borderBottomWidth: 1,
        borderBottomColor: '#F0F0F0',
        paddingVertical: 10,
    },
    reviewHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    reviewerName: { fontSize: 13, fontWeight: '700', color: '#222222' },
    miniStars: { flexDirection: 'row', gap: 2 },
    reviewComment: { fontSize: 13, color: '#444444', lineHeight: 18 },
});