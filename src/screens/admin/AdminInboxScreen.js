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
    FlatList,
    KeyboardAvoidingView,
    Modal,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { db } from '../../config/firebase';
import { useShop } from '../../context/ShopContext';

export default function AdminInboxScreen() {
    const { user } = useShop();
    const [threads, setThreads] = useState([]);
    const [loading, setLoading] = useState(true);

    const [activeThread, setActiveThread] = useState(null);
    const [chatMessages, setChatMessages] = useState([]);
    const [replyText, setReplyText] = useState('');

    useEffect(() => {
        const threadsRef = collection(db, 'support_threads');
        const unsubscribe = onSnapshot(
            threadsRef,
            (snapshot) => {
                const list = snapshot.docs.map((d) => ({
                    id: d.id,
                    ...d.data(),
                }));
                list.sort(
                    (a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0)
                );
                setThreads(list);
                setLoading(false);
            },
            () => {
                setLoading(false);
            }
        );

        return () => {
            if (typeof unsubscribe === 'function') unsubscribe();
        };
    }, []);

    useEffect(() => {
        if (!activeThread?.id) return;

        updateDoc(doc(db, 'support_threads', activeThread.id), {
            unreadByAdmin: false,
        }).catch(() => { });

        const msgsRef = collection(
            db,
            'support_threads',
            activeThread.id,
            'messages'
        );
        const unsubscribe = onSnapshot(
            msgsRef,
            (snapshot) => {
                const list = snapshot.docs.map((d) => ({
                    id: d.id,
                    ...d.data(),
                }));
                list.sort(
                    (a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)
                );
                setChatMessages(list);
            },
            () => { }
        );

        return () => {
            if (typeof unsubscribe === 'function') unsubscribe();
        };
    }, [activeThread?.id]);

    const handleAdminReply = async () => {
        const clean = replyText.trim();
        if (!clean || !activeThread?.id) return;

        setReplyText('');
        const threadRef = doc(db, 'support_threads', activeThread.id);
        const msgsRef = collection(
            db,
            'support_threads',
            activeThread.id,
            'messages'
        );

        await addDoc(msgsRef, {
            senderId: user?.uid || 'admin',
            senderRole: 'admin',
            text: clean,
            createdAt: serverTimestamp(),
        });

        await updateDoc(threadRef, {
            lastMessage: `Admin: ${clean}`,
            unreadByAdmin: false,
            updatedAt: serverTimestamp(),
        }).catch(() => { });
    };

    return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>กล่องรับความคิดเห็น & แชท (Admin)</Text>
                <Text style={styles.headerSub}>
                    ข้อความจากผู้ซื้อและผู้ขายทั้งหมด ({threads.length} รายการ)
                </Text>
            </View>

            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color="#0F146D" />
                </View>
            ) : (
                <FlatList
                    data={threads}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    renderItem={({ item }) => {
                        const isSeller = item.userRole === 'seller';
                        return (
                            <TouchableOpacity
                                style={[
                                    styles.threadCard,
                                    item.unreadByAdmin && styles.threadUnread,
                                ]}
                                onPress={() => setActiveThread(item)}
                            >
                                <View style={styles.threadTop}>
                                    <Text style={styles.senderName}>{item.userName}</Text>
                                    <View
                                        style={[
                                            styles.roleTag,
                                            { backgroundColor: isSeller ? '#FFF3E8' : '#E8F5E9' },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.roleTagText,
                                                { color: isSeller ? '#F57224' : '#2E7D32' },
                                            ]}
                                        >
                                            {isSeller ? 'คนขาย (Seller)' : 'คนซื้อ (Buyer)'}
                                        </Text>
                                    </View>
                                </View>

                                <Text style={styles.emailText}>{item.userEmail}</Text>
                                <View style={styles.lastMsgRow}>
                                    <Text style={styles.lastMsg} numberOfLines={1}>
                                        {item.lastMessage}
                                    </Text>
                                    {item.unreadByAdmin ? (
                                        <View style={styles.newDot}>
                                            <Text style={styles.newDotText}>ใหม่</Text>
                                        </View>
                                    ) : null}
                                </View>
                            </TouchableOpacity>
                        );
                    }}
                    ListEmptyComponent={
                        <View style={styles.emptyBox}>
                            <Ionicons name="chatbox-ellipses-outline" size={52} color="#CCC" />
                            <Text style={styles.emptyText}>
                                ยังไม่มีความคิดเห็นหรือข้อความจากผู้ใช้งาน
                            </Text>
                        </View>
                    }
                />
            )}

            <Modal
                visible={Boolean(activeThread)}
                animationType="slide"
                onRequestClose={() => setActiveThread(null)}
            >
                <SafeAreaView style={styles.modalSafe}>
                    <View style={styles.modalHeader}>
                        <TouchableOpacity onPress={() => setActiveThread(null)}>
                            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                        </TouchableOpacity>
                        <View style={{ marginLeft: 12, flex: 1 }}>
                            <Text style={styles.modalTitle}>{activeThread?.userName}</Text>
                            <Text style={styles.modalSub}>{activeThread?.userEmail}</Text>
                        </View>
                    </View>

                    <KeyboardAvoidingView
                        style={{ flex: 1 }}
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    >
                        <FlatList
                            data={chatMessages}
                            keyExtractor={(item) => item.id}
                            contentContainerStyle={{ padding: 14 }}
                            renderItem={({ item }) => {
                                const isAdmin = item.senderRole === 'admin';
                                return (
                                    <View
                                        style={[
                                            styles.msgRow,
                                            isAdmin ? styles.msgRight : styles.msgLeft,
                                        ]}
                                    >
                                        <View
                                            style={[
                                                styles.msgBubble,
                                                isAdmin ? styles.bubbleAdmin : styles.bubbleUser,
                                            ]}
                                        >
                                            <Text
                                                style={{
                                                    fontSize: 14,
                                                    color: isAdmin ? '#FFFFFF' : '#222222',
                                                }}
                                            >
                                                {item.text}
                                            </Text>
                                        </View>
                                    </View>
                                );
                            }}
                        />

                        <View style={styles.replyBar}>
                            <TextInput
                                style={styles.replyInput}
                                placeholder="พิมพ์ข้อความตอบกลับในฐานะ Admin..."
                                placeholderTextColor="#999999"
                                value={replyText}
                                onChangeText={setReplyText}
                            />
                            <TouchableOpacity
                                style={styles.replySendBtn}
                                onPress={handleAdminReply}
                            >
                                <Ionicons name="send" size={18} color="#FFFFFF" />
                            </TouchableOpacity>
                        </View>
                    </KeyboardAvoidingView>
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#F5F6FA' },
    header: {
        backgroundColor: '#0F146D',
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    headerTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
    headerSub: { fontSize: 12, color: '#D0D5FF', marginTop: 2 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    listContent: { padding: 14 },
    threadCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        padding: 14,
        marginBottom: 10,
        elevation: 2,
    },
    threadUnread: { borderLeftWidth: 4, borderLeftColor: '#F57224' },
    threadTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    senderName: { fontSize: 15, fontWeight: '800', color: '#222222' },
    roleTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
    roleTagText: { fontSize: 11, fontWeight: '700' },
    emailText: { fontSize: 12, color: '#666666', marginTop: 2 },
    lastMsgRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 8,
    },
    lastMsg: { fontSize: 13, color: '#333333', flex: 1, marginRight: 8 },
    newDot: {
        backgroundColor: '#F57224',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    newDotText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
    emptyBox: { alignItems: 'center', paddingVertical: 60 },
    emptyText: { fontSize: 14, color: '#777777', marginTop: 10 },
    modalSafe: { flex: 1, backgroundColor: '#F5F6FA' },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#0F146D',
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    modalTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
    modalSub: { fontSize: 11, color: '#D0D5FF' },
    msgRow: { flexDirection: 'row', marginBottom: 10 },
    msgRight: { justifyContent: 'flex-end' },
    msgLeft: { justifyContent: 'flex-start' },
    msgBubble: {
        maxWidth: '78%',
        borderRadius: 14,
        paddingHorizontal: 13,
        paddingVertical: 9,
    },
    bubbleAdmin: { backgroundColor: '#0F146D' },
    bubbleUser: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E5E7EB',
    },
    replyBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderTopWidth: 1,
        borderTopColor: '#E5E7EB',
    },
    replyInput: {
        flex: 1,
        backgroundColor: '#F3F4F6',
        borderRadius: 20,
        paddingHorizontal: 14,
        height: 40,
        fontSize: 14,
    },
    replySendBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#0F146D',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 8,
    },
});