"""Our own simple materials, written as Unreal text inside a map.

The game's shared material libraries differ from the editor's, so maps cannot use them (see CLAUDE.md).
These are instances of one stock material and belong to the map itself. The game keeps all compiled shaders in one
shared file, so a brand-new material has none and crashes the game. An instance reuses its parent's shaders.
The parent and all textures must come from packages that match the game's (tools/find_materials.py).
"""

# name: (package path of the textures, color, normal, specular, physical material, texture size in Unreal units)
LIBRARY = {
    'Concrete': ('TD-1_ServiceTunnels_P.Textures', 'TD-1_T_ConcWallModern_color', 'TD-1_T_ConcWallModern_normal',
                 'TD-1_T_ConcWallModern_spec', 'Concrete', 320),
    'FloorTile': ('TD-1_ServiceTunnels_P.Textures', 'TD1_T_FloorTileAgregate_color1', 'TD1_T_FloorTileAgregate_normal',
                  None, 'Concrete', 128),
    'CeilingPanel': ('TD-3_Interiors_P.Textures', 'TD-3_T_CeilingPanel_color', 'TD-3_T_CeilingPanel_normal',
                     'TD-3_T_CeilingPanel_spec', 'Metal', 128),
    'WallPanel': ('TD-2_PodPieces_P.Textures', 'TD-2_Props_T_WallPanel_color', 'TD-2_Props_T_WallPanel_normal',
                  'TD-2_Props_T_WallPanel_spec', 'Metal', 320),
    'Plywood': ('TD05_Props_M.Textures', 'TD05_Plywood01_color', 'TD05_Plywood01_normal', None, 'Wood', 200),
    'SmoothConcrete': ('TD-1_Mats_Common_P.Textures', 'TD-1_Props_T_ConcWall02_color', 'TD-1_Props_T_ConcWall02_normal',
        'TD-1_Props_T_ConcWall02_spec', 'Concrete', 320),
    'OldConcrete': ('PT_Props_MechRm_P.Textures', 'PT_Props_MechRoom_ConcWall1_color', 'PT_Props_MechRoom_ConcWall1_normal',
        None, 'Concrete', 320),
    'PanelConcrete': ('PT_Props_MechRm_P.Textures', 'PT_Props_MechRoom_ConcWallClean1_color', 'PT_Props_MechRoom_ConcWallClean1_normal',
        'PT_Props_MechRoom_ConcWallClean1_spec', 'Concrete', 320),
    'StainedConcrete': ('PT_Props_MechRm_P.Textures', 'PT_Props_MechRoom_ConcWallDirty1_color', 'PT_Props_MechRoom_ConcWallDirty1_normal',
        'PT_Props_MechRoom_ConcWallDirty1_spec', 'Concrete', 320),
    'Rock': ('TD-1_ServiceTunnels_P.Textures', 'TD-1_T_RockTilingPaint_color', 'TD-1_T_RockTilingPaint_normal',
        'TD-1_T_RockTilingPaint_spec', 'Concrete', 320),
    'DarkTile': ('TD-4_Atrium_Arch.Textures', 'TD-4_Props_T_ConcFloor01_color', 'TD-4_Props_T_ConcFloor01_normal',
        'TD-4_Props_T_ConcFloor01_spec', 'Concrete', 256),
    'StoneTile': ('TD-4_Exterior_Arch.Textures', 'TD-4_ExteriorTile01_color', 'TD-4_ExteriorTile01_normal',
        'TD-4_ExteriorTile01_spec', 'Concrete', 256),
    'Asphalt': ('TD-4_Exterior_Arch.Textures', 'TD04_Asphalt01_color', 'TD04_Asphalt01_normal',
        'TD04_Asphalt01_spec', 'Concrete', 256),
    'CarpetBlue': ('TD-2_PodPieces_P.Textures', 'TD02_Props_T_CarpetHousing_color', 'TD02_Props_T_CarpetHousing_normal',
        None, 'Carpet', 256),
    'CarpetPattern': ('TD-4_Mats_Common.Textures', 'TD04_Props_CarpetOffice_color', 'TD04_Props_CarpetOffice_normal',
        None, 'Carpet', 256),
    'CarpetTan': ('PT_Mats_Common_P.Textures.carpet', 'PT_Props_T_Carpet03_color', 'PT_Props_T_Carpet03_normal',
        None, 'Carpet', 128),
    'CarpetGrey': ('PT_Mats_Common_P.Textures.carpet', 'PT_Props_T_Carpet04_color', 'PT_Props_T_Carpet04_normal',
        None, 'Carpet', 128),
    'WoodPlanks': ('TD-2_Props_Misc.Textures', 'TD02_WoodPallet_color', 'TD02_WoodPallet_normal',
        None, 'Wood', 256),
    'Chipboard': ('TD05_Props_M.Textures', 'TD05_Plywood02_color', 'TD05_Plywood02_normal',
        None, 'Wood', 200),
    'WhiteMetal': ('TD-3_Arch_P.Textures', 'TD03_T_ShipMetal_color', 'TD03_T_ShipMetal_normal',
        'TD03_T_ShipMetal_spec', 'Metal', 256),
    'GreyMetal': ('TD-4_Mats_Common.Textures', 'TD-4_Props_T_MetalWall01_color', 'TD-4_Props_T_MetalWall01_normal',
        'TD-4_Props_T_MetalWall01_spec', 'Metal', 256),
    'CorrugatedMetal': ('TD-2_MetalStructure_P.Textures', 'TD02_Props_T_MetalRamp_color', 'TD02_Props_T_MetalRamp_normal',
        'TD02_Props_T_MetalRamp_spec', 'Metal', 200),
    'RubberBlack': ('TD05_Modular_Shoothouse.Textures', 'TD05_BallisticRubberWall_color01', 'TD05_BallisticRubberWall_normal',
        'TD05_BallisticRubberWall_spec', 'Rubber', 256),
    'RubberRed': ('TD05_Modular_Shoothouse.Textures', 'TD05_BallisticRubberWall_color02', 'TD05_BallisticRubberWall_normal',
        'TD05_BallisticRubberWall_spec', 'Rubber', 256),
    'RubberYellow': ('TD05_Modular_Shoothouse.Textures', 'TD05_BallisticRubberWall_color03', 'TD05_BallisticRubberWall_normal',
        'TD05_BallisticRubberWall_spec', 'Rubber', 256),
    'RubberBlue': ('TD05_Modular_Shoothouse.Textures', 'TD05_BallisticRubberWall_color04', 'TD05_BallisticRubberWall_normal',
        'TD05_BallisticRubberWall_spec', 'Rubber', 256),
}
FADED = {'WallPanel': 0.9}   # 0 keeps the texture's color, 1 makes it grey
PHYSICAL = {k: 'TD_Common_Material.PhysMats.PhysMat_' + k.replace('Carpet', 'carpet') for k in ('Concrete', 'Metal', 'Wood', 'Rubber', 'Carpet')}   # sounds and impacts


def name(key):
    return 'TDXM_' + key


# This one is in the released game's shader cache (RefShaderCache). Most stock materials that match are not.
PARENT = 'TD-3_Mats_Common_P.MatMaster.TD-3_Props_M_MAST_SatDish'
FLAT_SPEC = 'TD-3_Interiors_P.Textures.TD-3_T_CeilingPanel_spec'   # for textures that have no specular map


def material(key, ind='         '):
    """An instance of a stock material: same compiled shaders, our textures."""
    pkg, color, normal, spec, phys, _ = LIBRARY[key]
    m = name(key)
    tex = [('Diffuse Texture', '%s.%s' % (pkg, color)), ('Normal Texture', '%s.%s' % (pkg, normal)),
           ('Spec Texture', '%s.%s' % (pkg, spec) if spec else FLAT_SPEC)]
    num = [('Spec Intensity', 1.5 if spec else 0.3), ('Spec Contrast', 1.0), ('Spec Power', 30.0), ('Desaturation', FADED.get(key, 0.0))]
    L = ["Begin Object Class=MaterialInstanceConstant Name=%s ObjName=%s Archetype="
         "MaterialInstanceConstant'Engine.Default__MaterialInstanceConstant'" % (m, m)]
    for i, (p, v) in enumerate(num):
        L.append('   ScalarParameterValues(%d)=(ParameterName="%s",ParameterValue=%f)' % (i, p, v))
    for i, (p, v) in enumerate(tex):
        L.append('   TextureParameterValues(%d)=(ParameterName="%s",ParameterValue=Texture2D\'%s\')' % (i, p, v))
    L.append("   Parent=Material'%s'" % PARENT)
    L.append("   PhysMaterial=PhysicalMaterial'%s'" % PHYSICAL[phys])
    L.append('End Object')
    return [ind + s for s in L]


def holder(keys, more={}):
    """An invisible actor that carries the materials. It must come before the brushes that use them."""
    L = ["      Begin Actor Class=TargetPoint Name=TDX_Materials Archetype=TargetPoint'Engine.Default__TargetPoint'"]
    for k in keys:
        L += material(k)
    if more:
        import substitute                                    # stand-ins for stock materials the game cannot use
        L += [x for k, v in sorted(more.items(), key=lambda x: str(x[0])) if k for x in substitute.text(v)]
    return L + ['         Location=(X=0,Y=0,Z=-200)', '      End Actor']


def uv_scale(key):
    """Unreal repeats a texture every 128 units at scale 1."""
    return 128.0 / LIBRARY[key][5]
