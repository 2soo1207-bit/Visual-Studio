const paths={sword:'diamond-sword.png',widgets:'widgets.png',icons:'icons.png',font:'ascii.png'} as const
export type MinecraftAssets={ [key in keyof typeof paths]:HTMLImageElement }
export async function loadMinecraftAssets():Promise<MinecraftAssets>{
  const entries=await Promise.all(Object.entries(paths).map(async([key,path])=>{const image=new Image();image.src=import.meta.env.BASE_URL+'minecraft/'+path;await image.decode();return[key,image] as const}))
  return Object.fromEntries(entries) as MinecraftAssets
}
