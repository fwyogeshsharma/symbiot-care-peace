import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Video,
  VideoOff,
  Maximize2,
  Minimize2,
  RefreshCw,
  Wifi,
  WifiOff,
  Play,
  Pause,
  Grid2X2,
  LayoutGrid
} from 'lucide-react';
import SimulatedRoomFeed, { type Room } from './SimulatedRoomFeed';

// A camera with a youtubeId plays that stream; the others are animated demo feeds until
// real camera streams are connected.
const HOME_CAMERAS: { id: string; name: string; location: string; room?: Room; youtubeId?: string }[] = [
  { id: 'outdoor', name: 'Times Square', location: 'EarthCam public stream', youtubeId: 'ZxCeWQ3Lcig' },
  { id: 'venice-beach', name: 'Venice Beach', location: 'Teleport.camera public stream', youtubeId: 'EO_1LWqsCNE' },
  { id: 'venice-beach-2', name: 'Venice Beach', location: 'Teleport.camera public stream', youtubeId: 'EO_1LWqsCNE' },
  { id: 'bedroom', name: 'Bedroom', location: 'First floor', room: 'bedroom' },
];

interface CameraCardProps {
  camera: typeof HOME_CAMERAS[0];
  isConnected: boolean;
  isLoading: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onRefresh: () => void;
  onFullscreen: () => void;
  isFullscreen: boolean;
  t: (key: string, options?: Record<string, unknown>) => string;
}

const CameraCard = ({
  camera,
  isConnected,
  isLoading,
  onConnect,
  onDisconnect,
  onRefresh,
  onFullscreen,
  isFullscreen,
  t
}: CameraCardProps) => {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    if (isConnected) {
      const interval = setInterval(() => {
        setCurrentTime(new Date());
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [isConnected]);

  return (
    <Card className="overflow-hidden h-full flex flex-col">
      <CardHeader className="py-2 px-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Video className="w-4 h-4 text-primary flex-shrink-0" />
            <div className="min-w-0">
              <CardTitle className="text-sm truncate">{camera.name}</CardTitle>
              <p className="text-xs text-muted-foreground truncate">{camera.location}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {isConnected ? (
              <Badge variant="outline" className="border-success text-success text-xs px-1.5 py-0">
                <Wifi className="w-3 h-3 mr-1" />
                {t('tracking.cameraGrid.live')}
              </Badge>
            ) : (
              <Badge variant="outline" className="border-muted-foreground text-muted-foreground text-xs px-1.5 py-0">
                <WifiOff className="w-3 h-3 mr-1" />
                {t('tracking.cameraGrid.off')}
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0 flex-1">
        <div className="relative bg-black aspect-video w-full overflow-hidden">
          {!isConnected ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-muted/90">
              <VideoOff className="w-8 h-8 mb-2 text-muted-foreground" />
              <p className="text-muted-foreground mb-2 text-xs">{t('tracking.cameraGrid.notConnected')}</p>
              <Button size="sm" onClick={onConnect} disabled={isLoading}>
                <Play className="w-3 h-3 mr-1" />
                {isLoading ? t('tracking.cameraGrid.connecting') : t('tracking.cameraGrid.connect')}
              </Button>
            </div>
          ) : isLoading ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black z-10">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white mb-2"></div>
              <p className="text-white text-xs">{t('tracking.cameraGrid.loading')}</p>
            </div>
          ) : (
            <>
              {camera.youtubeId ? (
                <iframe
                  className="absolute inset-0 h-full w-full border-0"
                  src={`https://www.youtube.com/embed/${camera.youtubeId}?autoplay=1&mute=1&playsinline=1`}
                  title={camera.name}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              ) : (
                <SimulatedRoomFeed room={camera.room!} />
              )}
              {/* Overlay with timestamp */}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent px-2 py-1 pointer-events-none">
                <div className="flex items-center justify-between">
                  <p className="text-white/70 text-[10px] font-mono">
                    {currentTime.toLocaleTimeString()}
                  </p>
                  <span className="text-green-400 text-[10px] font-mono flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                    {camera.youtubeId ? 'LIVE' : 'DEMO'}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {isConnected && (
          <div className="p-1.5 border-t flex items-center justify-end gap-1">
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onRefresh} disabled={isLoading}>
              <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onFullscreen}>
              {isFullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            </Button>
            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={onDisconnect}>
              <Pause className="w-3 h-3 mr-1" />
              {t('tracking.cameraGrid.stop')}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

interface CameraGridProps {
  title?: string;
}

const CameraGrid = ({ title }: CameraGridProps) => {
  const { t } = useTranslation();
  const [cameraStates, setCameraStates] = useState<Record<string, { isConnected: boolean; isLoading: boolean }>>(() => {
    const initial: Record<string, { isConnected: boolean; isLoading: boolean }> = {};
    HOME_CAMERAS.forEach(cam => {
      initial[cam.id] = { isConnected: false, isLoading: false };
    });
    return initial;
  });
  const [fullscreenCamera, setFullscreenCamera] = useState<string | null>(null);
  const [allConnected, setAllConnected] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  const handleConnect = (cameraId: string) => {
    setCameraStates(prev => ({
      ...prev,
      [cameraId]: { ...prev[cameraId], isLoading: true }
    }));

    setTimeout(() => {
      setCameraStates(prev => ({
        ...prev,
        [cameraId]: { isConnected: true, isLoading: false }
      }));
    }, 1500);
  };

  const handleDisconnect = (cameraId: string) => {
    setCameraStates(prev => ({
      ...prev,
      [cameraId]: { isConnected: false, isLoading: false }
    }));
  };

  const handleRefresh = (cameraId: string) => {
    setCameraStates(prev => ({
      ...prev,
      [cameraId]: { ...prev[cameraId], isLoading: true }
    }));

    setTimeout(() => {
      setCameraStates(prev => ({
        ...prev,
        [cameraId]: { ...prev[cameraId], isLoading: false }
      }));
    }, 1000);
  };

  const handleFullscreen = (cameraId: string) => {
    setFullscreenCamera(fullscreenCamera === cameraId ? null : cameraId);
  };

  const handleConnectAll = () => {
    HOME_CAMERAS.forEach(cam => {
      setCameraStates(prev => ({
        ...prev,
        [cam.id]: { ...prev[cam.id], isLoading: true }
      }));
    });

    setTimeout(() => {
      setCameraStates(prev => {
        const newState = { ...prev };
        HOME_CAMERAS.forEach(cam => {
          newState[cam.id] = { isConnected: true, isLoading: false };
        });
        return newState;
      });
      setAllConnected(true);
    }, 2000);
  };

  const handleDisconnectAll = () => {
    HOME_CAMERAS.forEach(cam => {
      setCameraStates(prev => ({
        ...prev,
        [cam.id]: { isConnected: false, isLoading: false }
      }));
    });
    setAllConnected(false);
  };

  const connectedCount = Object.values(cameraStates).filter(s => s.isConnected).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Grid2X2 className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-semibold">{title || t('tracking.cameraGrid.title')}</h2>
          </div>
          <Badge variant="secondary">
            {connectedCount}/{HOME_CAMERAS.length} {t('tracking.cameraGrid.active')}
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          {!allConnected ? (
            <Button onClick={handleConnectAll} size="sm">
              <Play className="w-4 h-4 mr-2" />
              {t('tracking.cameraGrid.connectAll')}
            </Button>
          ) : (
            <Button onClick={handleDisconnectAll} variant="outline" size="sm">
              <Pause className="w-4 h-4 mr-2" />
              {t('tracking.cameraGrid.disconnectAll')}
            </Button>
          )}
        </div>
      </div>

      {fullscreenCamera ? (
        // Single camera fullscreen view
        <div ref={gridRef} className="w-full">
          {HOME_CAMERAS.filter(cam => cam.id === fullscreenCamera).map(camera => (
            <CameraCard
              key={camera.id}
              camera={camera}
              isConnected={cameraStates[camera.id]?.isConnected || false}
              isLoading={cameraStates[camera.id]?.isLoading || false}
              onConnect={() => handleConnect(camera.id)}
              onDisconnect={() => handleDisconnect(camera.id)}
              onRefresh={() => handleRefresh(camera.id)}
              onFullscreen={() => handleFullscreen(camera.id)}
              isFullscreen={true}
              t={t}
            />
          ))}
        </div>
      ) : (
        // 2x2 Grid view
        <div ref={gridRef} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HOME_CAMERAS.map(camera => (
            <CameraCard
              key={camera.id}
              camera={camera}
              isConnected={cameraStates[camera.id]?.isConnected || false}
              isLoading={cameraStates[camera.id]?.isLoading || false}
              onConnect={() => handleConnect(camera.id)}
              onDisconnect={() => handleDisconnect(camera.id)}
              onRefresh={() => handleRefresh(camera.id)}
              onFullscreen={() => handleFullscreen(camera.id)}
              isFullscreen={false}
              t={t}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default CameraGrid;
