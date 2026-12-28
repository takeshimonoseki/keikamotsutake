// Estimate inquiry only: never assumes cargo details or confirms a delivery.
export type CargoChoice = '' | 'small' | 'half' | 'full' | 'unknown';
export const CARGO_CHOICES = [
  {value:'small',label:'小口（段ボール数箱程度）'},
  {value:'half',label:'荷室の半分程度'},
  {value:'full',label:'ほぼ満載'},
  {value:'unknown',label:'分からない'}
] as const;
export function campaignCargoChoiceLabel(choice: CargoChoice) {
  return CARGO_CHOICES.find(item=>item.value===choice)?.label ?? '未確認';
}
export function campaignLineInquiry(distance: string, fare: number | null, choice: CargoChoice=''): string {
  const parts = ['年末年始の緊急配送について、見積相談をお願いします。'];
  if (distance.trim() && fare !== null) parts.push('距離目安：'+distance+'km','小口の参考概算：'+fare.toLocaleString('ja-JP')+'円');
  else parts.push('距離・料金は未確認です。');
  parts.push('物量目安：'+campaignCargoChoiceLabel(choice));
  parts.push('荷物の詳細・配送条件・対応可否・総額についてご案内ください。');
  return parts.join('\n');
}
export function campaignCargoDetail(content: string, count: string, dimensions: string, weight: string, choice: CargoChoice=''): string {
  return [choice?'物量目安: '+campaignCargoChoiceLabel(choice):'',content,count?'個数: '+count:'',dimensions?'寸法: '+dimensions:'',weight?'重量: '+weight:''].filter(Boolean).join(' / ');
}
