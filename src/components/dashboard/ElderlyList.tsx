import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

interface ElderlyPerson {
  id: string;
  full_name: string;
  photo_url: string | null;
  status: string;
  medical_conditions: string[] | null;
}

interface ElderlyListProps {
  elderlyPersons: ElderlyPerson[];
  selectedPersonId: string | null;
  onSelectPerson: (id: string | null) => void;
  variant?: 'grid' | 'list';
}

const ElderlyList = ({ elderlyPersons, selectedPersonId, onSelectPerson, variant = 'grid' }: ElderlyListProps) => {
  const { t } = useTranslation();
  // Who has a critical alert that nobody has resolved yet. Refreshed so a new one shows up
  // while the page is left open.
  const personIds = elderlyPersons.map((person) => person.id);
  const { data: criticalIds = [] } = useQuery({
    queryKey: ['critical-alert-people', personIds],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('alerts')
        .select('elderly_person_id')
        .in('elderly_person_id', personIds)
        .eq('severity', 'critical')
        .is('resolved_at', null)
        .or('status.is.null,status.neq.resolved');
      if (error) throw error;
      return (data ?? []).map((alert) => alert.elderly_person_id);
    },
    enabled: personIds.length > 0,
    refetchInterval: 30 * 1000,
  });

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <Card className="p-4 sm:p-6">
      <h3 className="text-base sm:text-lg font-semibold mb-4">{t('movement.elderlyList.title')}</h3>

      {elderlyPersons.length === 0 ? (
        <div className="text-center py-8">
          <User className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">{t('movement.elderlyList.noIndividuals')}</p>
        </div>
      ) : (
        <div className={variant === 'list' ? 'flex flex-col gap-3' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3'}>
          {elderlyPersons.map((person) => {
            const isCritical = criticalIds.includes(person.id);
            const isSelected = selectedPersonId === person.id;
            return (
            <div
              key={person.id}
              onClick={() => onSelectPerson(selectedPersonId === person.id ? null : person.id)}
              className={cn(
                'border rounded-lg hover:shadow-md hover:border-primary/50 transition-all cursor-pointer overflow-hidden',
                isSelected ? 'ring-2 ring-primary bg-primary/5 border-primary' : 'hover:bg-accent/50',
                // Comes last so the red outline wins over the selected and hover colours.
                isCritical && 'ring-2 ring-destructive border-destructive hover:border-destructive'
              )}
            >
              <div className="flex items-stretch">
                {/* Photo section - responsive width */}
                <div className={`${variant === 'list' ? 'w-20' : 'w-1/4 min-w-[100px]'} relative bg-gradient-to-br from-primary/5 to-primary/10 flex-shrink-0`}>
                  <Avatar className="w-full h-full rounded-none bg-white">
                    <AvatarImage
                      src={person.photo_url || undefined}
                      alt={person.full_name}
                      className="object-cover bg-white"
                    />
                    <AvatarFallback className={`bg-primary/10 text-primary font-bold ${variant === 'list' ? 'text-lg' : 'text-2xl'} rounded-none`}>
                      {getInitials(person.full_name)}
                    </AvatarFallback>
                  </Avatar>
                </div>

                {/* Content section */}
                <div className="flex-1 p-3 flex flex-col justify-center min-w-0">
                  <h4 className={`font-semibold ${variant === 'list' ? 'text-sm' : 'text-base'} leading-tight mb-2 break-words`}>
                    {person.full_name}
                  </h4>

                  <div className="flex items-center flex-wrap gap-1.5">
                    {isCritical && (
                      <Badge variant="destructive" className="text-xs whitespace-nowrap">
                        <AlertTriangle className="w-3 h-3 mr-1" />
                        {t('movement.elderlyList.criticalAlert', 'Critical alert')}
                      </Badge>
                    )}
                    <Badge
                      variant="outline"
                      className={`text-xs whitespace-nowrap ${person.status === 'active' ? 'border-success text-success' : 'border-muted'}`}
                    >
                      {t(`movement.elderlyList.status.${person.status}`, { defaultValue: person.status })}
                    </Badge>

                    {person.medical_conditions && person.medical_conditions.length > 0 && (
                      <Badge variant="secondary" className="text-xs whitespace-nowrap">
                        {person.medical_conditions.length} {person.medical_conditions.length > 1 ? t('movement.elderlyList.conditions') : t('movement.elderlyList.condition')}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};

export default ElderlyList;