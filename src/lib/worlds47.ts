export const worlds47={
 lunar_outpost:'Căn cứ Mặt Trăng',mars_valley:'Thung lũng Sao Hỏa',orbital_deck:'Đài quan sát quỹ đạo',
 coral_reef:'Rạn san hô',snow_forest:'Rừng tuyết',sunset_coast:'Bờ biển hoàng hôn',
 city_roof:'Sân thượng thành phố',lava_field:'Miệng núi lửa'
}
export type World47=keyof typeof worlds47
export function isWorld47(s:unknown):s is World47{return typeof s==='string'&&Object.hasOwnProperty.call(worlds47,s)}
