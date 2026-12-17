import { Ionicons } from '@expo/vector-icons';
import {
    addDoc,
    collection,
    doc,
    onSnapshot,
    serverTimestamp,
    setDoc,
} from 'firebase/firestore';
import React, { useEffect, useRef, useState } from 'react';
import {
    FlatList,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { db } from '../config/firebase';
import { useShop } from '../context/ShopContext';

export default function SupportChatScreen() {
    const { user, userRole } = useShop();
    const [messages, setMessages] = useState([]);
    const [inputText, setInputText] = useState('');
    const [sending, setSending] = useState(false);
    const flatListRef = useRef(null);

    useEffect(() => {
        if (!user?.uid) return;
        const msgsRef = collection(db, 'support_threads', user.uid, 'messages');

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
                setMessages(list);
            },
            () => { }
        );

        return () => {
            if (typeof unsubscribe === 'function') unsubscribe();
        };
    }, [user?.uid]);

    const handleSend = async () => {
        const clean = inputText.trim();
        if (!clean || !user?.uid || sending) return;

        setInputText('');
        setSending(true);
        try {
            const threadRef = doc(db, 'support_threads', user.uid);
            const msgsRef = collection(db, 'support_threads', user.uid, 'messages');

            await setDoc(
                threadRef,
                {
                    userId: user.uid,
                    userName: user.displayName || user.email || 'สมาชิก LazShop',
                    userEmail: user.email || '',
                    userRole: userRole || 'buyer',
                    lastMessage: clean,
                    unreadByAdmin: true,
                    updatedAt: serverTimestamp(),
                },
                { merge: true }
            );

            await addDoc(msgsRef, {
                senderId: user.uid,
                senderRole: userRole || 'buyer',
                text: clean,
                createdAt: serverTimestamp(),
            });
        } finally {
            setSending(false);
        }
    };

    return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
            <View style={styles.header}>
                <Ionicons name="chatbubbles" size={22} color="#FFFFFF" />
                <View style={{ marginLeft: 10 }}>
                    <Text style={styles.headerTitle}>ติดต่อ / ส่งความคิดเห็นถึง Admin</Text>
                    <Text style={styles.headerSub}>
                        สถานะบัญชีของคุณ:{' '}
                        {userRole === 'seller' ? 'ผู้ขาย (Seller)' : 'ผู้ซื้อ (Buyer)'}
                    </Text>
                </View>
            </View>

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <FlatList
                    ref={flatListRef}
                    data={messages}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.chatList}
                    onContentSizeChange={() =>
                        flatListRef.current?.scrollToEnd({ animated: true })
                    }
                    renderItem={({ item }) => {
                        const isAdminMsg = item.senderRole === 'admin';
                        return (
                            <View
                                style={[
                                    styles.bubbleRow,
                                    isAdminMsg ? styles.rowLeft : styles.rowRight,
                                ]}
                            >
                                <View
                                    style={[
                                        styles.bubble,
                                        isAdminMsg ? styles.adminBubble : styles.userBubble,
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.senderTag,
                                            { color: isAdminMsg ? '#0F146D' : '#FFE0CC' },
                                        ]}
                                    >
                                        {isAdminMsg ? '🛡️ ผู้ดูแลระบบ (Admin)' : 'คุณ'}
                                    </Text>
                                    <Text
                                        style={[
                                            styles.msgText,
                                            { color: isAdminMsg ? '#222222' : '#FFFFFF' },
                                        ]}
                                    >
                                        {item.text}
                                    </Text>
                                </View>
                            </View>
                        );
                    }}
                    ListEmptyComponent={
                        <View style={styles.emptyBox}>
                            <Ionicons name="mail-open-outline" size={48} color="#CCCCCC" />
                            <Text style={styles.emptyTitle}>
                                ส่งข้อความหรือข้อเสนอแนะถึง Admin
                            </Text>
                            <Text style={styles.emptyDesc}>
                                พิมพ์ข้อความด้านล่างเพื่อพูดคุยกับผู้ดูแลระบบโดยตรง
                            </Text>
                        </View>
                    }
                />

                <View style={styles.inputBar}>
                    <TextInput
                        style={styles.input}
                        placeholder="พิมพ์ข้อความหรือความคิดเห็นถึง Admin..."
                        placeholderTextColor="#999999"
                        value={inputText}
                        onChangeText={setInputText}
                    />
                    <TouchableOpacity style={styles.sendBtn} onPress={handleSend}>
                        <Ionicons name="send" size={18} color="#FFFFFF" />
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#F5F6FA' },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F57224',
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    headerTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
    headerSub: { fontSize: 11, color: '#FFF0E5', marginTop: 2 },
    chatList: { padding: 14, flexGrow: 1 },
    bubbleRow: { marginBottom: 10, flexDirection: 'row' },
    rowRight: { justifyContent: 'flex-end' },
    rowLeft: { justifyContent: 'flex-start' },
    bubble: {
        maxWidth: '78%',
        borderRadius: 14,
        paddingHorizontal: 13,
        paddingVertical: 9,
    },
    userBubble: { backgroundColor: '#F57224', borderBottomRightRadius: 4 },
    adminBubble: {
        backgroundColor: '#FFFFFF',
        borderBottomLeftRadius: 4,
        borderWidth: 1,
        borderColor: '#DCE0F5',
    },
    senderTag: { fontSize: 10, fontWeight: '800', marginBottom: 3 },
    msgText: { fontSize: 14, lineHeight: 19 },
    emptyBox: { alignItems: 'center', marginTop: 80, paddingHorizontal: 24 },
    emptyTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: '#555555',
        marginTop: 10,
    },
    emptyDesc: {
        fontSize: 12,
        color: '#888888',
        textAlign: 'center',
        marginTop: 4,
    },
    inputBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderTopWidth: 1,
        borderTopColor: '#E5E7EB',
    },
    input: {
        flex: 1,
        backgroundColor: '#F3F4F6',
        borderRadius: 20,
        paddingHorizontal: 14,
        height: 40,
        fontSize: 14,
        color: '#222222',
    },
    sendBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#F57224',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 8,
    },
});