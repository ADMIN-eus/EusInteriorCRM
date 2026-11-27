export interface BoqItemRow {
  id: string;
  catalogItemId?: string;
  itemCode?: string;
  room: string;
  item: string;
  specification: string;
  specCode?: string;
  materialGrade: 'basic' | 'premium' | 'luxury';
  length?: number;
  width?: number;
  quantity: number;
  unit: string;
  unitRate: number;
  brandMakes?: string;
}
