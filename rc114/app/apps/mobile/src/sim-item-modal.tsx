// Shared product detail / variant / modifier / quantity / special instruction modal for Cashier, Customer, and Waiter.

import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { formatRupiah, type CartSelectionInput, type SimMenuItem } from './sim-catalog';
import { ActionButton, DishThumb, ds, InputField, SheetModal, theme } from './design-system';

export function ItemConfigModal({
  item,
  onClose,
  onAdd,
}: {
  item: SimMenuItem | null;
  onClose: () => void;
  onAdd: (selection: CartSelectionInput) => void;
}) {
  const [variantId, setVariantId] = useState<string | null>(null);
  const [optionIds, setOptionIds] = useState<string[]>([]);
  const [qty, setQty] = useState<number>(1);
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    if (!item) return;
    setVariantId(item.variants[0]?.id ?? null);
    setOptionIds([]);
    setQty(1);
    setNote('');
  }, [item]);

  if (!item) return null;

  const selectedVariant = item.variants.find(v => v.id === variantId) ?? null;
  const basePrice = selectedVariant ? selectedVariant.price : item.price;
  const allOptions = item.modifierGroups.flatMap(g => g.options);
  const modPrice = optionIds.reduce((s, id) => s + (allOptions.find(o => o.id === id)?.price ?? 0), 0);
  const total = qty * (basePrice + modPrice);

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
    <SheetModal visible={!!item} title={item.name} onClose={onClose}>
      <View style={ds.row}>
        <DishThumb monogram={item.monogram} accentBg={item.accentBg} accentFg={item.accentFg} badge={item.badge} size={64} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={ds.money}>{formatRupiah(basePrice)}</Text>
          <Text style={ds.muted}>{item.description}</Text>
          <Text style={[ds.muted, { fontSize: 11 }]}>Estimasi masak ±{item.prepMinutes} menit</Text>
        </View>
      </View>

      {item.variants.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={ds.inputLabel}>Pilih Varian</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {item.variants.map(v => {
              const selected = v.id === variantId;
              return (
                <Pressable
                  key={v.id}
                  onPress={() => setVariantId(v.id)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: selected ? theme.brand : theme.fieldBorder,
                    backgroundColor: selected ? theme.brandSoft : theme.surface,
                  }}
                >
                  <Text style={{ fontWeight: '700', color: selected ? theme.brand : theme.ink }}>{v.name}</Text>
                  <Text style={ds.muted}>{formatRupiah(v.price)}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {item.modifierGroups.map(group => (
        <View key={group.id} style={{ gap: 8 }}>
          <View style={ds.rowBetween}>
            <Text style={ds.inputLabel}>{group.name}</Text>
            <Text style={ds.muted}>Maks. {group.max}</Text>
          </View>
          <View style={{ gap: 6 }}>
            {group.options.map(opt => {
              const checked = optionIds.includes(opt.id);
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => toggleOption(group.id, opt.id, group.max)}
                  style={[
                    ds.surface,
                    { paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
                    checked && { borderColor: theme.brand, backgroundColor: theme.brandSoft },
                  ]}
                >
                  <Text style={{ fontWeight: checked ? '700' : '500', color: checked ? theme.brand : theme.ink }}>
                    {checked ? '✓ ' : ''}{opt.name}
                  </Text>
                  <Text style={ds.muted}>{opt.price > 0 ? `+${formatRupiah(opt.price)}` : 'Gratis'}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}

      <InputField
        label="Catatan Khusus (opsional)"
        placeholder="Contoh: tanpa bawang, saus dipisah"
        value={note}
        onChangeText={setNote}
        maxLength={140}
      />

      <View style={[ds.rowBetween, { paddingTop: 4 }]}>
        <Text style={ds.inputLabel}>Jumlah</Text>
        <View style={ds.row}>
          <ActionButton label="−" variant="secondary" compact disabled={qty <= 1} onPress={() => setQty(q => Math.max(1, q - 1))} />
          <Text style={[ds.money, { minWidth: 28, textAlign: 'center' }]}>{qty}</Text>
          <ActionButton label="+" variant="secondary" compact disabled={qty >= 50} onPress={() => setQty(q => Math.min(50, q + 1))} />
        </View>
      </View>

      <ActionButton
        label={`Tambah ke Keranjang · ${formatRupiah(total)}`}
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
      />
    </SheetModal>
  );
}
