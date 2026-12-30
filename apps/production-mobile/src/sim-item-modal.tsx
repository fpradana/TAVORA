// CP17: Product customization bottom sheet matching customer.css EA25/EA29 (.detail-media + .detail-body).
// Dark forest showcase stage with real food photography, crisp option fieldsets, qty stepper, and primary CTA.

import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { formatRupiah, type CartSelectionInput, type SimMenuItem } from './sim-catalog';
import { getMenuImage, useWorkspaceCatalog } from './menu-assets';
import { ActionButton, ds, InputField, SheetModal, webTokens } from './design-system';

export function ItemConfigModal({
  item,
  onClose,
  onAdd,
}: {
  item: SimMenuItem | null;
  onClose: () => void;
  onAdd: (selection: CartSelectionInput) => void;
}) {
  const catalog=useWorkspaceCatalog();
  const [variantId, setVariantId] = useState<string | null>(null);
  const [optionIds, setOptionIds] = useState<string[]>([]);
  const [qty, setQty] = useState<number>(1);
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    if (!item) return;
    setVariantId(item.variants[0]?.id ?? null);
    setOptionIds(item.modifierGroups.flatMap(g=>g.defaultOptionIds??[]));
    setQty(1);
    setNote('');
  }, [item]);

  if (!item) return null;

  const selectedVariant = item.variants.find(v => v.id === variantId) ?? null;
  const basePrice = selectedVariant ? selectedVariant.price : item.price;
  const allOptions = item.modifierGroups.flatMap(g => g.options);
  const modPrice = optionIds.reduce((s, id) => s + (allOptions.find(o => o.id === id)?.price ?? 0), 0);
  const total = qty * (basePrice + modPrice);
  const categoryName = catalog.categories.find(c => c.id === item.categoryId)?.name ?? 'Menu';

  function toggleOption(groupId: string, optionId: string, max: number) {
    const group = item!.modifierGroups.find(g => g.id === groupId);
    if (!group) return;
    setOptionIds(prev => {
      if (prev.includes(optionId)) return prev.filter(id => id !== optionId);
      const groupOptIds = new Set(group.options.map(o => o.id));
      const currentInGroup = prev.filter(id => groupOptIds.has(id));
      if (max === 1) {
        return [...prev.filter(id => !groupOptIds.has(id)), optionId];
      }
      if (currentInGroup.length >= max) return prev;
      return [...prev, optionId];
    });
  }

  return (
    <SheetModal visible={!!item} title={item.name} onClose={onClose} noHeader>
      {/* Dark forest showcase stage matching customer_photo_detail.png */}
      <View
        style={{
          backgroundColor: webTokens.customer.heroBg,
          paddingTop: 18,
          paddingBottom: 22,
          paddingHorizontal: 20,
          alignItems: 'center',
        }}
      >
        <Pressable
          onPress={onClose}
          accessibilityLabel="Tutup detail menu"
          style={{
            position: 'absolute',
            left: 16,
            top: 16,
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: 'rgba(255,255,255,0.14)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.28)',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 22, lineHeight: 24 }}>×</Text>
        </Pressable>

        <Text style={{ color: '#C6D4C9', fontSize: 10, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' }}>
          {categoryName}
        </Text>
        <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '700', letterSpacing: -0.5, marginTop: 3, marginBottom: 14 }}>
          {item.name}
        </Text>

        <View
          style={{
            width: 196,
            height: 176,
            borderRadius: 20,
            backgroundColor: '#EFECE6',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 12,
          }}
        >
          <Image source={catalog.qa ? getMenuImage(item.id) : item.image} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
        </View>
      </View>

      {/* Crisp white body */}
      <View style={{ padding: 20, gap: 16 }}>
        <View style={{ gap: 4 }}>
          <Text style={{ fontSize: 13, color: webTokens.customer.muted, lineHeight: 19 }}>{item.description}</Text>
          <View style={[ds.rowBetween, { marginTop: 4 }]}>
            <Text style={{ fontSize: 23, fontWeight: '800', color: webTokens.customer.primary, fontVariant: ['tabular-nums'], letterSpacing: -0.5 }}>
              {formatRupiah(basePrice)}
            </Text>
            <Text style={ds.muted}>Estimasi ±{item.prepMinutes} menit</Text>
          </View>
        </View>

        {item.variants.length > 0 && (
          <View style={{ borderWidth: 1, borderColor: '#DDE4DB', borderRadius: 14, padding: 12, gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: webTokens.customer.ink }}>Pilih Varian · Wajib 1</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {item.variants.map(v => {
                const selected = v.id === variantId;
                return (
                  <Pressable
                    key={v.id}
                    onPress={() => setVariantId(v.id)}
                    style={{
                      flexGrow: 1,
                      minWidth: 120,
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      borderRadius: 12,
                      borderWidth: 1.5,
                      borderColor: selected ? '#77977E' : '#E2E5DD',
                      backgroundColor: selected ? '#E8F0E7' : '#F7F7F4',
                    }}
                  >
                    <Text style={{ fontWeight: '700', fontSize: 13, color: selected ? webTokens.customer.primary : webTokens.customer.ink }}>
                      {v.name}
                    </Text>
                    <Text style={ds.muted}>{formatRupiah(v.price)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {item.modifierGroups.map(group => (
          <View key={group.id} style={{ borderWidth: 1, borderColor: '#DDE4DB', borderRadius: 14, padding: 12, gap: 8 }}>
            <View style={ds.rowBetween}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: webTokens.customer.ink }}>{group.name}</Text>
              <Text style={ds.muted}>0–{group.max} pilihan</Text>
            </View>
            <View style={{ gap: 6 }}>
              {group.options.map(opt => {
                const checked = optionIds.includes(opt.id);
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => toggleOption(group.id, opt.id, group.max)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 11,
                      minHeight: 46,
                      borderRadius: 12,
                      borderWidth: 1.5,
                      borderColor: checked ? '#77977E' : 'transparent',
                      backgroundColor: checked ? '#E8F0E7' : '#F7F7F4',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <View style={ds.row}>
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 5,
                          borderWidth: 1.5,
                          borderColor: checked ? webTokens.customer.primary : '#9DA8A1',
                          backgroundColor: checked ? webTokens.customer.primary : '#FFFFFF',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {checked && <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>✓</Text>}
                      </View>
                      <Text style={{ fontWeight: checked ? '700' : '500', color: webTokens.customer.ink, fontSize: 14 }}>
                        {opt.name}
                      </Text>
                    </View>
                    <Text style={[ds.muted, { fontVariant: ['tabular-nums'] }]}>
                      {opt.price > 0 ? `+${formatRupiah(opt.price)}` : 'Gratis'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

        <InputField
          label="Catatan Khusus (opsional)"
          placeholder="Contoh: tanpa bawang, sambal dipisah"
          value={note}
          onChangeText={setNote}
          maxLength={140}
        />

        {/* Stepper + primary add button matching .detail-footer */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingTop: 14,
            borderTopWidth: 1,
            borderColor: '#DCE3DA',
          }}
        >
          <View style={ds.row}>
            <Pressable
              disabled={qty <= 1}
              onPress={() => setQty(q => Math.max(1, q - 1))}
              style={{
                width: 42,
                height: 44,
                borderRadius: 22,
                borderWidth: 1,
                borderColor: webTokens.customer.line,
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: qty <= 1 ? 0.45 : 1,
              }}
            >
              <Text style={{ fontSize: 20, fontWeight: '700', color: webTokens.customer.ink }}>−</Text>
            </Pressable>
            <Text style={{ minWidth: 26, textAlign: 'center', fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
              {qty}
            </Text>
            <Pressable
              disabled={qty >= 50}
              onPress={() => setQty(q => Math.min(50, q + 1))}
              style={{
                width: 42,
                height: 44,
                borderRadius: 22,
                borderWidth: 1,
                borderColor: webTokens.customer.line,
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: qty >= 50 ? 0.45 : 1,
              }}
            >
              <Text style={{ fontSize: 20, fontWeight: '700', color: webTokens.customer.ink }}>+</Text>
            </Pressable>
          </View>

          <ActionButton
            label={`Tambah · ${formatRupiah(total)}`}
            onPress={() => {
              onAdd({
                itemId: item.id,
                qty,
                variantId,
                optionIds,
                note,
              });
              onClose();
            }}
            style={{ flex: 1, minHeight: 48, borderRadius: 15 }}
          />
        </View>
      </View>
    </SheetModal>
  );
}
