# normal ears and normal chances: only God and Invisible, so the enemies behave as in a real match
import os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\','/')+'/'
G='getall TDPawn Location | getall TDDoorUseVolume bDoorIsOpen'
L=['0 God | Invisible true | getall TDDoorUseVolume Location | '+G]
def go(x,y,z,n,yaw=0): L.extend(['0.4 BugItGo %d %d %d 0 %d 0'%(x,y,z,yaw),'0.7 StartFire','0.4 StopFire | '+G]+['0.6 '+G]*n)
go(904,150,93,14); go(904,600,93,14)
open(R+'ai/steps.txt','w').write('\n'.join(L))
