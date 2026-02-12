import { useState, useEffect } from 'react';
import { Play, Square, Clock, Edit2, X, Check, FileText } from 'lucide-react';
import { supabase, DailyNote } from '../lib/supabase';

interface TimerProps {
  timeType: 'norm' | 'drive' | 'overtime';
  label: string;
  color: string;
  onUpdate: () => void;
  onAutoSwitchToOvertime?: () => void;
  autoStart?: boolean;
}

export function Timer({ timeType, label, color, onUpdate, onAutoSwitchToOvertime, autoStart = false }: TimerProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [currentEntryId, setCurrentEntryId] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [manualStartTime, setManualStartTime] = useState('09:00');
  const [manualEndTime, setManualEndTime] = useState('17:00');
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [networkNumber, setNetworkNumber] = useState('');
  const [noteText, setNoteText] = useState('');
  const [copyToWeek, setCopyToWeek] = useState(false);

  const MAX_NORM_TIME = 7.5 * 3600;

  const closeModal = () => {
    setShowEditModal(false);
    setManualStartTime('09:00');
    setManualEndTime('17:00');
  };

  const openNoteModal = () => {
    setShowNoteModal(true);
    setCopyToWeek(false);
  };

  const closeNoteModal = () => {
    setShowNoteModal(false);
    setCopyToWeek(false);
  };

  const getWeekDates = () => {
    const today = new Date();
    const currentDay = today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() - (currentDay === 0 ? 6 : currentDay - 1));

    const dates = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      dates.push(date);
    }
    return dates;
  };

  const saveNote = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const todayDate = new Date().toISOString().split('T')[0];
    const datesToUpdate = [todayDate];

    if (copyToWeek) {
      const weekDates = getWeekDates();
      weekDates.forEach((date, index) => {
        const dateStr = date.toISOString().split('T')[0];
        if (index < 5 && dateStr !== todayDate) {
          datesToUpdate.push(dateStr);
        }
      });
    }

    for (const date of datesToUpdate) {
      const { data: existing } = await supabase
        .from('daily_notes')
        .select('id')
        .eq('date', date)
        .eq('user_id', user.id)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('daily_notes')
          .update({
            network_number: networkNumber,
            note_text: noteText,
            updated_at: new Date().toISOString()
          })
          .eq('id', existing.id);
      } else {
        await supabase
          .from('daily_notes')
          .insert({
            date,
            user_id: user.id,
            network_number: networkNumber,
            note_text: noteText
          });
      }
    }

    closeNoteModal();
    onUpdate();
  };

  useEffect(() => {
    if (autoStart && !isRunning) {
      handleStart();
    }
  }, [autoStart]);

  useEffect(() => {
    const loadTodayTotal = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const todayDate = new Date().toISOString().split('T')[0];
      const { data } = await supabase
        .from('time_entries')
        .select('duration_seconds')
        .eq('date', todayDate)
        .eq('time_type', timeType)
        .eq('user_id', user.id)
        .maybeSingle();

      if (data) {
        setElapsedSeconds(data.duration_seconds);
      }
    };

    const loadTodayNote = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const todayDate = new Date().toISOString().split('T')[0];
      const { data } = await supabase
        .from('daily_notes')
        .select('*')
        .eq('date', todayDate)
        .eq('user_id', user.id)
        .maybeSingle();

      if (data) {
        setNetworkNumber(data.network_number);
        setNoteText(data.note_text);
      }
    };

    const restoreActiveTimer = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const storageKey = `activeTimer_${timeType}_${user.id}`;
      const savedTimer = localStorage.getItem(storageKey);

      if (savedTimer) {
        const { startTime, entryId, date } = JSON.parse(savedTimer);
        const todayDate = new Date().toISOString().split('T')[0];

        if (date === todayDate) {
          setStartTime(new Date(startTime));
          setCurrentEntryId(entryId);
          setIsRunning(true);
        } else {
          localStorage.removeItem(storageKey);
        }
      }
    };

    loadTodayTotal();
    loadTodayNote();
    restoreActiveTimer();
  }, [timeType]);

  useEffect(() => {
    let interval: number | undefined;

    if (isRunning && startTime) {
      const loadBaseAndStartTimer = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const todayDate = new Date().toISOString().split('T')[0];
        const { data } = await supabase
          .from('time_entries')
          .select('duration_seconds')
          .eq('date', todayDate)
          .eq('time_type', timeType)
          .eq('user_id', user.id)
          .maybeSingle();

        const baseElapsed = data?.duration_seconds || 0;

        interval = window.setInterval(() => {
          const now = new Date();
          const sessionElapsed = Math.floor((now.getTime() - startTime.getTime()) / 1000);
          const totalElapsed = baseElapsed + sessionElapsed;

          if (timeType === 'norm' && totalElapsed >= MAX_NORM_TIME) {
            clearInterval(interval);
            setElapsedSeconds(MAX_NORM_TIME);
            handleAutoStop();
          } else {
            setElapsedSeconds(totalElapsed);
          }
        }, 1000);
      };

      loadBaseAndStartTimer();
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, startTime, timeType]);

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStart = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const now = new Date();
    const todayDate = now.toISOString().split('T')[0];
    setStartTime(now);
    setIsRunning(true);

    const { data: existingEntry } = await supabase
      .from('time_entries')
      .select('*')
      .eq('date', todayDate)
      .eq('time_type', timeType)
      .eq('user_id', user.id)
      .maybeSingle();

    let entryId: string;

    if (existingEntry) {
      entryId = existingEntry.id;
      setCurrentEntryId(existingEntry.id);
    } else {
      const { data, error } = await supabase
        .from('time_entries')
        .insert({
          date: todayDate,
          time_type: timeType,
          start_time: now.toISOString(),
          end_time: now.toISOString(),
          duration_seconds: 0,
          user_id: user.id
        })
        .select()
        .maybeSingle();

      if (error) {
        console.error('Error starting timer:', error);
        return;
      } else if (data) {
        entryId = data.id;
        setCurrentEntryId(data.id);
      } else {
        return;
      }
    }

    const storageKey = `activeTimer_${timeType}_${user.id}`;
    localStorage.setItem(storageKey, JSON.stringify({
      startTime: now.toISOString(),
      entryId,
      date: todayDate
    }));
  };

  const handleStop = async () => {
    if (!currentEntryId || !startTime) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const now = new Date();
    const newDuration = Math.floor((now.getTime() - startTime.getTime()) / 1000);

    const { data: currentEntry } = await supabase
      .from('time_entries')
      .select('duration_seconds')
      .eq('id', currentEntryId)
      .maybeSingle();

    const totalDuration = (currentEntry?.duration_seconds || 0) + newDuration;

    const { error } = await supabase
      .from('time_entries')
      .update({
        end_time: now.toISOString(),
        duration_seconds: totalDuration,
        updated_at: now.toISOString()
      })
      .eq('id', currentEntryId);

    if (error) {
      console.error('Error stopping timer:', error);
    }

    const storageKey = `activeTimer_${timeType}_${user.id}`;
    localStorage.removeItem(storageKey);

    setIsRunning(false);
    setStartTime(null);
    setCurrentEntryId(null);
    setElapsedSeconds(totalDuration);
    onUpdate();
  };

  const handleAutoStop = async () => {
    if (!currentEntryId || !startTime) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const now = new Date();

    const { error } = await supabase
      .from('time_entries')
      .update({
        end_time: now.toISOString(),
        duration_seconds: MAX_NORM_TIME,
        updated_at: now.toISOString()
      })
      .eq('id', currentEntryId);

    if (error) {
      console.error('Error auto-stopping timer:', error);
    }

    const storageKey = `activeTimer_${timeType}_${user.id}`;
    localStorage.removeItem(storageKey);

    setIsRunning(false);
    setStartTime(null);
    setCurrentEntryId(null);
    setElapsedSeconds(MAX_NORM_TIME);
    onUpdate();

    if (onAutoSwitchToOvertime) {
      onAutoSwitchToOvertime();
    }
  };

  const handleSaveManualTime = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [startHours, startMinutes] = manualStartTime.split(':').map(Number);
    const [endHours, endMinutes] = manualEndTime.split(':').map(Number);

    const startTotalMinutes = startHours * 60 + startMinutes;
    const endTotalMinutes = endHours * 60 + endMinutes;

    if (endTotalMinutes <= startTotalMinutes) {
      alert('End time must be after start time');
      return;
    }

    const durationSeconds = (endTotalMinutes - startTotalMinutes) * 60;

    const now = new Date();
    const todayDate = now.toISOString().split('T')[0];

    const startDateTime = new Date(`${todayDate}T${manualStartTime}:00`);
    const endDateTime = new Date(`${todayDate}T${manualEndTime}:00`);

    const { data: existingEntry } = await supabase
      .from('time_entries')
      .select('*')
      .eq('date', todayDate)
      .eq('time_type', timeType)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existingEntry) {
      const newTotal = existingEntry.duration_seconds + durationSeconds;
      const { error } = await supabase
        .from('time_entries')
        .update({
          duration_seconds: newTotal,
          end_time: endDateTime.toISOString(),
          updated_at: now.toISOString()
        })
        .eq('id', existingEntry.id);

      if (error) {
        console.error('Error updating manual time:', error);
        return;
      }
      setElapsedSeconds(newTotal);
    } else {
      const { error } = await supabase
        .from('time_entries')
        .insert({
          date: todayDate,
          time_type: timeType,
          start_time: startDateTime.toISOString(),
          end_time: endDateTime.toISOString(),
          duration_seconds: durationSeconds,
          user_id: user.id
        });

      if (error) {
        console.error('Error saving manual time:', error);
        return;
      }
      setElapsedSeconds(durationSeconds);
    }

    closeModal();
    onUpdate();
  };

  const getDisplayTime = () => {
    return formatTime(elapsedSeconds);
  };

  return (
    <div className="bg-gray-800 rounded-lg p-4 border-l-4" style={{ borderColor: color }}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5" style={{ color }} />
          <span className="font-semibold text-white">{label}</span>
        </div>
        <div className="text-2xl font-mono text-white">
          {getDisplayTime()}
        </div>
      </div>

      {(networkNumber || noteText) && (
        <div className="mb-3 p-2 bg-gray-700/50 rounded border border-gray-600">
          <div className="text-xs text-gray-400 mb-1">Network info</div>
          <div className="text-sm text-white">
            {networkNumber && <span className="font-semibold">{networkNumber}</span>}
            {networkNumber && noteText && <span className="mx-1">-</span>}
            {noteText && <span>{noteText}</span>}
          </div>
        </div>
      )}

      <div className="flex gap-2 justify-center">
        {!isRunning ? (
          <>
            <button
              onClick={handleStart}
              disabled={timeType === 'norm' && elapsedSeconds >= MAX_NORM_TIME}
              className="flex-1 py-3 rounded-lg font-semibold transition-all flex items-center justify-center gap-2 text-white bg-yellow-600 hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Play className="w-5 h-5" />
              {timeType === 'norm' && elapsedSeconds >= MAX_NORM_TIME ? 'Max Reached' : 'Start'}
            </button>
            <button
              onClick={() => setShowEditModal(true)}
              className="flex-1 py-3 rounded-lg font-semibold transition-all flex items-center justify-center gap-2 text-white bg-gray-400 hover:bg-gray-500"
              title="Add manual time"
            >
              <Edit2 className="w-5 h-5" />
              Manual
            </button>
            <button
              onClick={openNoteModal}
              className="flex-1 py-3 rounded-lg font-semibold transition-all flex items-center justify-center gap-2 text-white bg-amber-700 hover:bg-amber-800"
            >
              <FileText className="w-5 h-5" />
              Note
            </button>
          </>
        ) : (
          <button
            onClick={handleStop}
            className="w-32 bg-red-600 hover:bg-red-700 py-3 rounded-lg font-semibold transition-all flex items-center justify-center gap-2 text-white"
          >
            <Square className="w-5 h-5" />
            Stop
          </button>
        )}
      </div>

      {showEditModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-gray-800 rounded-lg p-6 w-full max-w-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-white">Add Manual Time</h3>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-gray-400 block mb-2">Start Time</label>
                  <input
                    type="time"
                    value={manualStartTime}
                    onChange={(e) => setManualStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-sm text-gray-400 block mb-2">End Time</label>
                  <input
                    type="time"
                    value={manualEndTime}
                    onChange={(e) => setManualEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  onClick={closeModal}
                  className="flex-1 px-4 py-2 rounded-lg font-semibold transition-all text-white bg-gray-700 hover:bg-gray-600 flex items-center justify-center gap-2"
                >
                  <X className="w-4 h-4" />
                  Cancel
                </button>
                <button
                  onClick={handleSaveManualTime}
                  className="flex-1 px-4 py-2 rounded-lg font-semibold transition-all text-white flex items-center justify-center gap-2"
                  style={{ backgroundColor: color }}
                >
                  <Check className="w-4 h-4" />
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showNoteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-lg p-6 max-w-md w-full">
            <h3 className="text-xl font-bold text-white mb-4">Daily Note</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Network Number
                </label>
                <input
                  type="text"
                  value={networkNumber}
                  onChange={(e) => setNetworkNumber(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter network number"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Note
                </label>
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  placeholder="Enter note text"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="copyToWeekTimer"
                  checked={copyToWeek}
                  onChange={(e) => setCopyToWeek(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-blue-600 focus:ring-2 focus:ring-blue-500"
                />
                <label htmlFor="copyToWeekTimer" className="text-sm text-gray-300">
                  Copy to rest of week (Mon-Fri only)
                </label>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={saveNote}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium transition-colors"
              >
                Save
              </button>
              <button
                onClick={closeNoteModal}
                className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
