import { useEffect, useState } from 'react';
import { supabase, TimeEntry, DailyNote } from '../lib/supabase';
import { History as HistoryIcon, Trash2, ChevronDown, ChevronRight } from 'lucide-react';

interface HistoryProps {
  refreshTrigger: number;
}

interface GroupedEntries {
  [date: string]: TimeEntry[];
}

interface DailyNotes {
  [date: string]: DailyNote;
}

export function History({ refreshTrigger }: HistoryProps) {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [dailyNotes, setDailyNotes] = useState<DailyNotes>({});
  const [loading, setLoading] = useState(true);
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadEntries();
  }, [refreshTrigger]);

  const loadEntries = async () => {
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('time_entries')
      .select('*')
      .eq('user_id', user.id)
      .not('end_time', 'is', null)
      .order('date', { ascending: false })
      .order('start_time', { ascending: false })
      .limit(100);

    if (error) {
      console.error('Error loading entries:', error);
    } else {
      setEntries(data as TimeEntry[]);
    }

    const { data: notesData } = await supabase
      .from('daily_notes')
      .select('*')
      .eq('user_id', user.id)
      .order('date', { ascending: false });

    if (notesData) {
      const notesMap: DailyNotes = {};
      (notesData as DailyNote[]).forEach(note => {
        notesMap[note.date] = note;
      });
      setDailyNotes(notesMap);
    }

    setLoading(false);
  };

  const groupEntriesByDate = (entries: TimeEntry[]): GroupedEntries => {
    return entries.reduce((groups: GroupedEntries, entry) => {
      const date = entry.date;
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(entry);
      return groups;
    }, {});
  };

  const deleteEntry = async (id: string) => {
    const { error } = await supabase
      .from('time_entries')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting entry:', error);
    } else {
      loadEntries();
    }
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
  };

  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('en-GB', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  const formatDate = (dateStr: string) => {
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  };

  const calculateDayTotal = (dayEntries: TimeEntry[]) => {
    return dayEntries.reduce((sum, entry) => sum + entry.duration_seconds, 0);
  };

  const toggleDay = (date: string) => {
    setExpandedDays(prev => {
      const newSet = new Set(prev);
      if (newSet.has(date)) {
        newSet.delete(date);
      } else {
        newSet.add(date);
      }
      return newSet;
    });
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'norm': return 'text-green-400 bg-green-900/30';
      case 'drive': return 'text-blue-400 bg-blue-900/30';
      case 'overtime': return 'text-orange-400 bg-orange-900/30';
      default: return 'text-gray-400 bg-gray-900/30';
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'norm': return 'Norm Time';
      case 'drive': return 'Drive Time';
      case 'overtime': return 'Overtime';
      default: return type;
    }
  };

  if (loading) {
    return (
      <div className="bg-gray-800 rounded-lg p-4">
        <div className="text-center text-gray-400">Loading...</div>
      </div>
    );
  }

  const groupedEntries = groupEntriesByDate(entries);
  const dates = Object.keys(groupedEntries);

  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <div className="flex items-center gap-2 mb-4">
        <HistoryIcon className="w-5 h-5 text-blue-400" />
        <h2 className="text-xl font-bold text-white">History</h2>
        <span className="text-sm text-gray-400">({entries.length} entries)</span>
      </div>

      {entries.length === 0 ? (
        <div className="text-center text-gray-400 py-8">
          No time entries yet. Start tracking time to see your history!
        </div>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {dates.map((date) => {
            const dayEntries = groupedEntries[date];
            const dayTotal = calculateDayTotal(dayEntries);
            const isExpanded = expandedDays.has(date);

            return (
              <div key={date} className="space-y-2">
                <button
                  onClick={() => toggleDay(date)}
                  className="w-full flex items-center justify-between px-3 py-2 bg-gray-700/50 hover:bg-gray-700 rounded transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-gray-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    )}
                    <div className="font-semibold text-white">{formatDate(date)}</div>
                    <div className="text-xs text-gray-400">({dayEntries.length} entries)</div>
                  </div>
                  <div className="text-sm text-blue-400 font-semibold">
                    {formatTime(dayTotal)}
                  </div>
                </button>

                {isExpanded && (
                  <div className="space-y-2 pl-4">
                    {dailyNotes[date] && (dailyNotes[date].network_number || dailyNotes[date].note_text) && (
                      <div className="bg-blue-900/20 border border-blue-700/30 rounded-lg p-3 mb-3">
                        <div className="text-xs font-semibold text-blue-300 mb-1">Network Info</div>
                        <div className="text-sm text-white">
                          {dailyNotes[date].network_number && (
                            <span className="font-semibold">{dailyNotes[date].network_number}</span>
                          )}
                          {dailyNotes[date].network_number && dailyNotes[date].note_text && (
                            <span className="mx-1">-</span>
                          )}
                          {dailyNotes[date].note_text && (
                            <span>{dailyNotes[date].note_text}</span>
                          )}
                        </div>
                      </div>
                    )}
                    {dayEntries.map((entry) => (
                      <div
                        key={entry.id}
                        className="bg-gray-700 rounded-lg p-3 flex items-start justify-between gap-3"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`px-2 py-1 rounded text-xs font-semibold ${getTypeColor(entry.time_type)}`}>
                              {getTypeLabel(entry.time_type)}
                            </span>
                            <span className="text-lg font-bold text-white">
                              {formatTime(entry.duration_seconds)}
                            </span>
                          </div>
                          <div className="text-sm text-gray-400">
                            Start: {formatDateTime(entry.start_time)}
                          </div>
                          {entry.end_time && (
                            <div className="text-sm text-gray-400">
                              End: {formatDateTime(entry.end_time)}
                            </div>
                          )}
                        </div>
                        <button
                          onClick={() => deleteEntry(entry.id)}
                          className="text-red-400 hover:text-red-300 transition-colors p-2"
                          title="Delete entry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
