import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
// หากไฟล์นี้อยู่ใน src/screens/buyer/ ให้เปลี่ยน '../context/ShopContext' เป็น '../../context/ShopContext'
import { useShop } from '../context/ShopContext';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80';

const QUICK_PROMPTS = [
  'แนะนำสินค้าขายดี',
  'งบไม่เกิน 2,000 บาท',
  'สินค้าพร้อมส่งทั้งหมด',
  'หูฟัง / คีย์บอร์ด',
  'ของแต่งบ้านและกาแฟ',
];

export default function AiAssistantScreen({ navigation }) {
  const { products, addToCart } = useShop();
  const flatListRef = useRef(null);

  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'welcome-1',
      sender: 'ai',
      text: 'สวัสดีครับ! ผมคือผู้ช่วยช้อปปิ้ง AI ของ LazShop\nคุณสามารถบอกงบประมาณ หมวดหมู่ที่สนใจ หรือพิมพ์คำถามได้เลย เช่น "งบไม่เกิน 2000" หรือ "แนะนำสินค้าขายดี"',
      recommendedProducts: [],
    },
  ]);

  const availableProducts = useMemo(() => products || [], [products]);

  const generateAiResponse = (userQuery) => {
    const q = userQuery.toLowerCase().trim();
    let matched = [...availableProducts];
    let replyText = '';

    // 1. ตรวจจับงบประมาณตัวเลข เช่น "ไม่เกิน 2000", "งบ 1500", "ต่ำกว่า 3000"
    const priceMatch = q.match(/(\d[\d,]*)/);
    const budget = priceMatch ? Number(priceMatch[1].replace(/,/g, '')) : null;

    if (budget && budget >= 100) {
      matched = matched.filter((p) => Number(p.price) <= budget);
      if (matched.length > 0) {
        replyText = `คัดเลือกสินค้าในงบไม่เกิน ฿${budget.toLocaleString()} มาให้ทั้งหมด ${matched.length} รายการครับ:`;
      } else {
        return {
          text: `ขออภัยครับ ตอนนี้ยังไม่มีสินค้าที่ราคาไม่เกิน ฿${budget.toLocaleString()} ลองเพิ่มงบอีกนิดไหมครับ?`,
          recommendedProducts: availableProducts
            .slice()
            .sort((a, b) => Number(a.price) - Number(b.price))
            .slice(0, 2),
        };
      }
    }

    // 2. ตรวจจับคำค้นหาตามหมวดหมู่และคีย์เวิร์ด
    if (
      q.includes('หูฟัง') ||
      q.includes('คีย์บอร์ด') ||
      q.includes('อิเล็กทรอนิกส์') ||
      q.includes('ไอที') ||
      q.includes('electronics')
    ) {
      matched = matched.filter(
        (p) =>
          p.category === 'Electronics' ||
          p.name.toLowerCase().includes('หูฟัง') ||
          p.name.toLowerCase().includes('คีย์บอร์ด')
      );
      replyText =
        replyText || 'นี่คือสินค้าหมวด Electronics และอุปกรณ์ไอทีแนะนำสำหรับคุณครับ:';
    } else if (
      q.includes('รองเท้า') ||
      q.includes('นาฬิกา') ||
      q.includes('แฟชั่น') ||
      q.includes('แต่งตัว') ||
      q.includes('fashion')
    ) {
      matched = matched.filter(
        (p) =>
          p.category === 'Fashion' ||
          p.name.toLowerCase().includes('รองเท้า') ||
          p.name.toLowerCase().includes('นาฬิกา')
      );
      replyText = replyText || 'สินค้าแฟชั่นดีไซน์ยอดนิยมที่เข้ากับทุกสไตล์ครับ:';
    } else if (
      q.includes('โคมไฟ') ||
      q.includes('กาแฟ') ||
      q.includes('บ้าน') ||
      q.includes('ห้อง') ||
      q.includes('home')
    ) {
      matched = matched.filter(
        (p) =>
          p.category === 'Home & Living' ||
          p.name.toLowerCase().includes('โคมไฟ') ||
          p.name.toLowerCase().includes('กาแฟ')
      );
      replyText = replyText || 'ไอเทมแต่งบ้านและเครื่องชงกาแฟสุดคุ้มครับ:';
    } else if (
      q.includes('สมาร์ทวอทช์') ||
      q.includes('ลำโพง') ||
      q.includes('แกดเจ็ต') ||
      q.includes('ออกกำลัง') ||
      q.includes('gadget')
    ) {
      matched = matched.filter(
        (p) =>
          p.category === 'Gadgets' ||
          p.name.toLowerCase().includes('สมาร์ทวอทช์') ||
          p.name.toLowerCase().includes('ลำโพง')
      );
      replyText = replyText || 'แกดเจ็ตอัจฉริยะที่กำลังมาแรงในตอนนี้ครับ:';
    } else if (q.includes('พร้อมส่ง') || q.includes('มีของ')) {
      matched = matched.filter((p) => Number(p.stock || 0) > 0);
      replyText = `ตอนนี้มีสินค้าพร้อมจัดส่งทันที ${matched.length} รายการครับ:`;
    } else if (
      q.includes('ขายดี') ||
      q.includes('แนะนำ') ||
      q.includes('ยอดนิยม') ||
      q.includes('ฮิต')
    ) {
      matched = matched
        .filter((p) => Number(p.stock || 0) > 0)
        .sort((a, b) => Number(b.sold || 0) - Number(a.sold || 0))
        .slice(0, 4);
      replyText = 'จัดอันดับสินค้าขายดีและเรตติ้งสูงสุดในร้านมาให้แล้วครับ:';
    } else if (q.includes('ถูก') || q.includes('ประหยัด')) {
      matched = matched
        .slice()
        .sort((a, b) => Number(a.price) - Number(b.price))
        .slice(0, 3);
      replyText = 'นี่คือรายการสินค้าที่ราคาประหยัดที่สุดในร้านตอนนี้ครับ:';
    } else if (!budget) {
      // ค้นหาตรงจากชื่อหรือรายละเอียดสินค้า
      const keywordMatched = matched.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      );

      if (keywordMatched.length > 0) {
        matched = keywordMatched;
        replyText = `พบสินค้าที่ตรงกับ "${userQuery}" จำนวน ${matched.length} รายการครับ:`;
      } else {
        matched = availableProducts
          .filter((p) => Number(p.stock || 0) > 0)
          .slice(0, 3);
        replyText = `ยังไม่พบสินค้าที่ตรงกับ "${userQuery}" โดยตรง แต่ผมคัดสินค้าพร้อมส่งที่น่าสนใจมาแนะนำแทนครับ:`;
      }
    }

    return {
      text: replyText,
      recommendedProducts: matched.slice(0, 4),
    };
  };

  const handleSend = (customPrompt) => {
    const queryText = (customPrompt ?? inputText).trim();
    if (!queryText) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: queryText,
      recommendedProducts: [],
    };

    const aiReply = generateAiResponse(queryText);
    const aiMsg = {
      id: `ai-${Date.now() + 1}`,
      sender: 'ai',
      text: aiReply.text,
      recommendedProducts: aiReply.recommendedProducts,
    };

    setMessages((prev) => [...prev, userMsg, aiMsg]);
    if (!customPrompt) setInputText('');

    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleQuickAddCart = (product) => {
    const result = addToCart(product, 1);
    if (result?.success) {
      Alert.alert('เพิ่มลงตะกร้าแล้ว', `เพิ่ม "${product.name}" เรียบร้อย`);
    } else {
      Alert.alert('ไม่สามารถเพิ่มได้', result?.message || 'สินค้าหมดชั่วคราว');
    }
  };

  const renderMessageItem = ({ item }) => {
    const isAi = item.sender === 'ai';

    return (
      <View
        style={[
          styles.msgWrapper,
          isAi ? styles.aiMsgWrapper : styles.userMsgWrapper,
        ]}
      >
        {isAi && (
          <View style={styles.aiAvatar}>
            <Ionicons name="sparkles" size={16} color="#FFFFFF" />
          </View>
        )}

        <View style={styles.msgContentCol}>
          <View
            style={[
              styles.bubble,
              isAi ? styles.aiBubble : styles.userBubble,
            ]}
          >
            <Text style={isAi ? styles.aiText : styles.userText}>
              {item.text}
            </Text>
          </View>

          {isAi &&
            Array.isArray(item.recommendedProducts) &&
            item.recommendedProducts.length > 0 && (
              <View style={styles.cardsContainer}>
                {item.recommendedProducts.map((prod) => {
                  const inStock = Number(prod.stock || 0) > 0;
                  return (
                    <TouchableOpacity
                      key={prod.id}
                      style={styles.productCard}
                      activeOpacity={0.85}
                      onPress={() => {
                        if (navigation?.navigate) {
                          navigation.navigate('ProductDetail', {
                            productId: prod.id,
                            product: prod,
                          });
                        }
                      }}
                    >
                      <Image
                        source={{ uri: prod.imageUrl || FALLBACK_IMAGE }}
                        style={styles.productImage}
                      />
                      <View style={styles.productInfo}>
                        <Text style={styles.productName} numberOfLines={1}>
                          {prod.name}
                        </Text>
                        <Text style={styles.productMeta}>
                          ⭐ {prod.rating || 4.8} • ขายแล้ว {prod.sold || 0} ชิ้น
                        </Text>
                        <View style={styles.productBottomRow}>
                          <Text style={styles.productPrice}>
                            ฿{Number(prod.price || 0).toLocaleString()}
                          </Text>
                          <TouchableOpacity
                            style={[
                              styles.addBtn,
                              !inStock && styles.addBtnDisabled,
                            ]}
                            disabled={!inStock}
                            onPress={() => handleQuickAddCart(prod)}
                          >
                            <Ionicons name="cart" size={13} color="#FFF" />
                            <Text style={styles.addBtnText}>
                              {inStock ? 'ใส่ตะกร้า' : 'สินค้าหมด'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIcon}>
            <Ionicons name="sparkles" size={18} color="#FFFFFF" />
          </View>
          <View>
            <Text style={styles.headerTitle}>ผู้ช่วย AI อัจฉริยะ</Text>
            <Text style={styles.headerSub}>
              พร้อมแนะนำสินค้าตรงใจจากข้อมูลร้านค้าจริง
            </Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessageItem}
          contentContainerStyle={styles.chatList}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: true })
          }
        />

        {/* ปุ่มคำถามด่วน */}
        <View style={styles.quickBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickScroll}
          >
            {QUICK_PROMPTS.map((prompt) => (
              <TouchableOpacity
                key={prompt}
                style={styles.quickChip}
                onPress={() => handleSend(prompt)}
              >
                <Text style={styles.quickChipText}>{prompt}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* ช่องพิมพ์ข้อความ */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.textInput}
            placeholder="พิมพ์ถาม AI เช่น งบไม่เกิน 2000..."
            placeholderTextColor="#999"
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={() => handleSend()}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={styles.sendBtn}
            onPress={() => handleSend()}
          >
            <Ionicons name="send" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0F146D',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#0F146D' },
  headerSub: { fontSize: 12, color: '#666666', marginTop: 1 },
  chatList: { padding: 14, paddingBottom: 20 },
  msgWrapper: {
    flexDirection: 'row',
    marginBottom: 14,
    maxWidth: '92%',
  },
  aiMsgWrapper: { alignSelf: 'flex-start' },
  userMsgWrapper: { alignSelf: 'flex-end', justifyContent: 'flex-end' },
  aiAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F57224',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    marginTop: 2,
  },
  msgContentCol: { flex: 1 },
  bubble: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  aiBubble: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#EAEAEA',
  },
  userBubble: {
    backgroundColor: '#F57224',
    borderTopRightRadius: 4,
    alignSelf: 'flex-end',
  },
  aiText: { fontSize: 14, color: '#222222', lineHeight: 20 },
  userText: { fontSize: 14, color: '#FFFFFF', lineHeight: 20 },
  cardsContainer: { marginTop: 8, gap: 8 },
  productCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  productImage: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: '#F0F0F0',
  },
  productInfo: {
    flex: 1,
    marginLeft: 10,
    justifyContent: 'space-between',
  },
  productName: { fontSize: 13, fontWeight: '700', color: '#222' },
  productMeta: { fontSize: 11, color: '#666' },
  productBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  productPrice: { fontSize: 14, fontWeight: '800', color: '#F57224' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F57224',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    gap: 4,
  },
  addBtnDisabled: { backgroundColor: '#BDBDBD' },
  addBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  quickBar: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  quickScroll: { paddingHorizontal: 12, gap: 8 },
  quickChip: {
    backgroundColor: '#FFF3EC',
    borderWidth: 1,
    borderColor: '#FFD6BE',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  quickChipText: { fontSize: 12, color: '#F57224', fontWeight: '600' },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
    gap: 8,
  },
  textInput: {
    flex: 1,
    height: 42,
    backgroundColor: '#F5F6FA',
    borderRadius: 20,
    paddingHorizontal: 16,
    fontSize: 14,
    color: '#222',
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0F146D',
    justifyContent: 'center',
    alignItems: 'center',
  },
});