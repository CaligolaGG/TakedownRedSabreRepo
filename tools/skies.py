"""Skies: writes the chosen one into a map (make_maker_map.py), and makes the previews for the map maker.

usage: python skies.py          writes mapmaker/web/skies from pictures taken in the game: build and photograph work/ai/skies.mjs first
The list of skies is SKIES in mapmaker/web/geometry.js. All of them use sky masters that are in the game's shader file.
"""
import os

# model, size, height of its origin: in the proportions of the stock maps, and inside the biggest world the engine allows
DOMES = {'sphere': ('MapTemplates.Sky.SM_SkySphere', 50.0, 0.0), 'dome2': ('TD-2_Sky.Mesh.TD-2_Sky_SM_SkyDome', 300.0, -10400.0), 'dome3': ('TD-3_Sky.Mesh.TD-3_Sky_SM_SkyDome', 300.0, -10400.0)}


def material(sky, name='TDXS_Sky', ind='         '):
    """Our own instance of a stock sky master: only numbers and colors change, so its compiled shaders fit."""
    m = sky['material']
    if isinstance(m, str):
        return []
    L = ["Begin Object Class=MaterialInstanceConstant Name=%s ObjName=%s Archetype=MaterialInstanceConstant'Engine.Default__MaterialInstanceConstant'" % (name, name)]
    L += ['   ScalarParameterValues(%d)=(ParameterName="%s",ParameterValue=%f)' % (i, k, v) for i, (k, v) in enumerate(m['num'].items())]
    L += ['   VectorParameterValues(%d)=(ParameterName="%s",ParameterValue=(R=%f,G=%f,B=%f,A=%f))' % (i, k, *v) for i, (k, v) in enumerate(m['vec'].items())]
    return [ind + s for s in L + ["   Parent=Material'%s'" % m['parent'], 'End Object']]


ONLY_SKY = '            LightingChannels=(bInitialized=True,BSP=False,Static=False,Dynamic=False,CompositeDynamic=False,Unnamed_1=True)'


def cloud_sun(yaw, pitch, name='CloudSun'):
    """The clouds of the 'sphere' sky are lit by the map's main sun, as in Killhouse and Biolab. Ours shines on nothing but the sky."""
    u = lambda d: int(round(d * 65536 / 360)) & 65535
    return ["      Begin Actor Class=DominantDirectionalLight Name=%s Archetype=DominantDirectionalLight'Engine.Default__DominantDirectionalLight'" % name,
            "         Begin Object Class=DominantDirectionalLightComponent Name=DominantDirectionalLightComponent0 ObjName=DominantDirectionalLightComponent_%s Archetype=DominantDirectionalLightComponent'Engine.Default__DominantDirectionalLight:DominantDirectionalLightComponent0'" % name,
            '            CastShadows=False', '            CastStaticShadows=False', '            CastDynamicShadows=False', ONLY_SKY, '         End Object',
            '         Rotation=(Pitch=%d,Yaw=%d,Roll=0)' % (u(pitch), u(yaw)), '         Location=(X=0,Y=0,Z=2500)', '      End Actor']


def dome(sky, name='Sky', at=(0, 0, 0), size=1.0, mat='TDXS_Sky'):
    model, scale, z = DOMES[sky['dome']]; m = sky['material']; scale *= size
    ref = "MaterialInstanceConstant'%s'" % mat if not isinstance(m, str) else "%s'%s'" % ('MaterialInstanceConstant' if m.endswith('_INST') else 'Material', m)
    return ["      Begin Actor Class=StaticMeshActor Name=%s Archetype=StaticMeshActor'Engine.Default__StaticMeshActor'" % name,
            "         Begin Object Class=StaticMeshComponent Name=StaticMeshComponent0 ObjName=StaticMeshComponent_%s Archetype=StaticMeshComponent'Engine.Default__StaticMeshActor:StaticMeshComponent0'" % name,
            "            StaticMesh=StaticMesh'%s'" % model, '            Materials(0)=%s' % ref, '            CastShadow=False', '            bAcceptsLights=False' if sky['dome'] != 'sphere' else ONLY_SKY,
            # not part of the baked light, which would turn the clouds black
            '            bUsePrecomputedShadows=False', '            CollideActors=False', '            BlockActors=False', '            BlockRigidBody=False', '         End Object',
            '         bCollideActors=False', '         bBlockActors=False', '         Location=(X=%f,Y=%f,Z=%f)' % (at[0], at[1], at[2] + z * size), '         DrawScale=%f' % scale, '      End Actor']


def sun(name, yaw, pitch, color, bright, soft):
    """A light from far away, baked into the map like the lamps."""
    c = [int(color[k:k + 2], 16) for k in (1, 3, 5)]; u = lambda d: int(round(d * 65536 / 360)) & 65535
    return ["      Begin Actor Class=DirectionalLight Name=%s Archetype=DirectionalLight'Engine.Default__DirectionalLight'" % name,
            "         Begin Object Class=DirectionalLightComponent Name=DirectionalLightComponent0 ObjName=DirectionalLightComponent_%s Archetype=DirectionalLightComponent'Engine.Default__DirectionalLight:DirectionalLightComponent0'" % name,
            '            LightmassSettings=(LightSourceAngle=%f)' % soft, '            Brightness=%f' % bright, '            LightColor=(B=%d,G=%d,R=%d,A=0)' % (c[2], c[1], c[0]), '         End Object',
            '         Rotation=(Pitch=%d,Yaw=%d,Roll=0)' % (u(pitch), u(yaw)), '         Location=(X=0,Y=0,Z=2000)', '      End Actor']


def actors(sky):
    L = dome(sky) + (cloud_sun(*sky['light']) if sky['dome'] == 'sphere' else [])
    if sky['sun']:
        yaw, pitch, color, bright, soft, around = sky['sun']
        L += sun('Sun', yaw, pitch, color, bright, soft) + sun('SkyGlow', yaw, -89, color, around, 60)        # the second one stands for the light of the whole sky
    return L


def panorama(first=2):
    """Turns pictures of the test map (work/ai/skies.mjs: five sides of a cube for each sky) into the round views the map maker shows."""
    import json
    import subprocess
    import numpy as np
    from PIL import Image
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = os.path.join(root, 'mapmaker/web/skies'); os.makedirs(out, exist_ok=True)
    js = "import('file:///%s/mapmaker/web/geometry.js').then(G=>console.log(JSON.stringify(Object.entries(G.SKIES).map(([k,v])=>[k,v.dome]))))" % root.replace(os.sep, '/')
    W, H = 2048, 1024
    az = ((np.arange(W) + .5) / W - .5) * 2 * np.pi; el = (.5 - (np.arange(H) + .5) / H) * np.pi
    el = np.maximum(el, np.radians(-1)); az, el = np.meshgrid(az, el); d = np.stack([np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el)], -1)
    for n, (key, kind) in enumerate(json.loads(subprocess.check_output(['node', '-e', js]))):
        side = []
        for k in range(5):
            a = np.asarray(Image.open(os.path.join(root, 'work/ai/AITest-%d.png' % (first + 5 * n + k))).convert('RGB')).astype(np.float32)
            t = np.linspace(0, 1, 110)[None, :, None]                                       # clock: filled from left and right
            a[78:108, 425:535] = a[78:108, 419:425].mean(1, keepdims=True) * (1 - t) + a[78:108, 535:541].mean(1, keepdims=True) * t
            a[92:126, 150:275] = a[92:126, 275:400][:, ::-1]                                # 'lighting needs to be rebuilt'
            a[430:, 670:760] = a[430:, 580:670][:, ::-1]                                    # Steam's message
            side.append(a[:, 210:750])
        # The pictures were taken 180 high in a dome only about 1100 wide. Where does each direction hit the dome, and where was that in the picture?
        rad, high, low = (1024, 1024, 0) if kind == 'sphere' else (1123.4, 428.5, 52)
        A = (d[..., 0] ** 2 + d[..., 1] ** 2) / rad ** 2 + d[..., 2] ** 2 / high ** 2; B = 2 * d[..., 2] * low / high ** 2; C = low ** 2 / high ** 2 - 1
        q = d * ((-B + np.sqrt(B * B - 4 * A * C)) / (2 * A))[..., None]; q[..., 2] -= 180
        img = np.zeros((H, W, 3), np.float32); best = np.full((H, W), -1e9)
        for k in range(5):
            c, s = [(1, 0), (0, 1), (-1, 0), (0, -1), (1, 0)][k]
            f, r, u = (q[..., 0] * c + q[..., 1] * s, -q[..., 0] * s + q[..., 1] * c, q[..., 2]) if k < 4 else (q[..., 2], q[..., 1], -q[..., 0])
            use = f > best; best = np.where(use, f, best); g = np.maximum(f, 1e-6)
            px = np.clip(270 + r / g * 270 - .5, 0, 538.99); py = np.clip(270 - u / g * 270 - .5, 0, 538.99); x, y = px.astype(int), py.astype(int); fx, fy = (px - x)[..., None], (py - y)[..., None]; a = side[k]
            v = (a[y, x] * (1 - fx) + a[y, x + 1] * fx) * (1 - fy) + (a[y + 1, x] * (1 - fx) + a[y + 1, x + 1] * fx) * fy
            img[use] = v[use]
        if kind == 'sphere':                                                                # the sun lies on the edge between two pictures
            x, y = int((142.6 / 360 + .5) * W), int((.5 - 48 / 180) * H); near = img[y - 14:y + 15, x - 20:x + 21].reshape(-1, 3); color = near[near.sum(1).argmax()].copy()
            yy, xx = np.mgrid[0:H, 0:W]; r = np.hypot((xx - x) * np.cos(np.radians(48)), yy - y); m = np.clip(11 - r, 0, 1)[..., None]; img = img * (1 - m) + color * m
        below = np.clip((np.arange(H) - H / 2) / (H / 2), 0, 1)[:, None, None]; row = img[H // 2 + 2].mean(0); img = img * (1 - np.minimum(below * 6, 1)) + row * .6 * np.minimum(below * 6, 1)      # under the horizon: an even color
        im = Image.fromarray(img.clip(0, 255).astype(np.uint8)); im.save(os.path.join(out, key + '.webp'), quality=88)
        x = int(W * (.5 + 135 / 360)); im.crop((x - 200, 180, x + 200, 500)).resize((160, 128)).save(os.path.join(out, key + '-s.webp'), quality=85)
    print(len(os.listdir(out)), 'files in', out)


if __name__ == '__main__':
    panorama()
