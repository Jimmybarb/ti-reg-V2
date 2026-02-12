import { useEffect, useState } from 'react';
import { supabase, TimeEntry, DailyNote } from '../lib/supabase';
import { Calendar, FileText, Mail, Download, Edit2, X, Check } from 'lucide-react';

interface WeekViewProps {
  refreshTrigger: number;
}

interface DayTotal {
  date: string;
  dayName: string;
  norm: number;
  drive: number;
  overtime: number;
  total: number;
  networkNumber?: string;
  noteText?: string;
}

export function WeekView({ refreshTrigger }: WeekViewProps) {
  const [weekData, setWeekData] = useState<DayTotal[]>([]);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [networkNumber, setNetworkNumber] = useState('');
  const [noteText, setNoteText] = useState('');
  const [copyToWeek, setCopyToWeek] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [showEditTimeModal, setShowEditTimeModal] = useState(false);
  const [editTimeDate, setEditTimeDate] = useState('');
  const [normStartTime, setNormStartTime] = useState('09:00');
  const [normEndTime, setNormEndTime] = useState('09:00');
  const [driveStartTime, setDriveStartTime] = useState('09:00');
  const [driveEndTime, setDriveEndTime] = useState('09:00');
  const [overtimeStartTime, setOvertimeStartTime] = useState('09:00');
  const [overtimeEndTime, setOvertimeEndTime] = useState('09:00');

  useEffect(() => {
    loadWeekData();
  }, [refreshTrigger]);

  useEffect(() => {
    const setupMidnightRefresh = () => {
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);

      const msUntilMidnight = midnight.getTime() - now.getTime();

      const timeoutId = setTimeout(() => {
        loadWeekData();
        setupMidnightRefresh();
      }, msUntilMidnight);

      return timeoutId;
    };

    const timeoutId = setupMidnightRefresh();

    return () => {
      clearTimeout(timeoutId);
    };
  }, []);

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

  const getWeekNumber = (date: Date): number => {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
  };

  const formatDate = (dateStr: string) => {
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  };

  const openNoteModal = (date: string, networkNum: string, text: string) => {
    setSelectedDate(date);
    setNetworkNumber(networkNum);
    setNoteText(text);
    setCopyToWeek(false);
    setShowNoteModal(true);
  };

  const closeNoteModal = () => {
    setShowNoteModal(false);
    setSelectedDate('');
    setNetworkNumber('');
    setNoteText('');
    setCopyToWeek(false);
  };

  const secondsToTimeRange = (seconds: number) => {
    if (seconds === 0) {
      return { start: '09:00', end: '09:00' };
    }
    const hours = seconds / 3600;
    const endHour = 9 + hours;
    const endHourInt = Math.floor(endHour);
    const endMinutes = Math.round((endHour - endHourInt) * 60);
    return {
      start: '09:00',
      end: `${endHourInt.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`
    };
  };

  const openEditTimeModal = (date: string, norm: number, drive: number, overtime: number) => {
    setEditTimeDate(date);

    const normTimes = secondsToTimeRange(norm);
    setNormStartTime(normTimes.start);
    setNormEndTime(normTimes.end);

    const driveTimes = secondsToTimeRange(drive);
    setDriveStartTime(driveTimes.start);
    setDriveEndTime(driveTimes.end);

    const overtimeTimes = secondsToTimeRange(overtime);
    setOvertimeStartTime(overtimeTimes.start);
    setOvertimeEndTime(overtimeTimes.end);

    setShowEditTimeModal(true);
  };

  const closeEditTimeModal = () => {
    setShowEditTimeModal(false);
    setEditTimeDate('');
    setNormStartTime('09:00');
    setNormEndTime('09:00');
    setDriveStartTime('09:00');
    setDriveEndTime('09:00');
    setOvertimeStartTime('09:00');
    setOvertimeEndTime('09:00');
  };

  const calculateDuration = (startTime: string, endTime: string): number => {
    const [startHours, startMinutes] = startTime.split(':').map(Number);
    const [endHours, endMinutes] = endTime.split(':').map(Number);

    const startTotalMinutes = startHours * 60 + startMinutes;
    const endTotalMinutes = endHours * 60 + endMinutes;

    if (endTotalMinutes <= startTotalMinutes) {
      return 0;
    }

    return (endTotalMinutes - startTotalMinutes) * 60;
  };

  const saveEditedTime = async () => {
    if (!editTimeDate) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const normSeconds = calculateDuration(normStartTime, normEndTime);
    const driveSeconds = calculateDuration(driveStartTime, driveEndTime);
    const overtimeSeconds = calculateDuration(overtimeStartTime, overtimeEndTime);

    const timeTypes = [
      { type: 'norm', seconds: normSeconds, start: normStartTime, end: normEndTime },
      { type: 'drive', seconds: driveSeconds, start: driveStartTime, end: driveEndTime },
      { type: 'overtime', seconds: overtimeSeconds, start: overtimeStartTime, end: overtimeEndTime }
    ];

    for (const { type, seconds, start, end } of timeTypes) {
      const { data: existing } = await supabase
        .from('time_entries')
        .select('id')
        .eq('date', editTimeDate)
        .eq('time_type', type)
        .eq('user_id', user.id)
        .maybeSingle();

      if (seconds > 0) {
        const startDateTime = new Date(`${editTimeDate}T${start}:00`);
        const endDateTime = new Date(`${editTimeDate}T${end}:00`);

        if (existing) {
          await supabase
            .from('time_entries')
            .update({
              duration_seconds: seconds,
              start_time: startDateTime.toISOString(),
              end_time: endDateTime.toISOString(),
              updated_at: new Date().toISOString()
            })
            .eq('id', existing.id);
        } else {
          await supabase
            .from('time_entries')
            .insert({
              date: editTimeDate,
              time_type: type,
              start_time: startDateTime.toISOString(),
              end_time: endDateTime.toISOString(),
              duration_seconds: seconds,
              user_id: user.id
            });
        }
      } else if (existing) {
        await supabase
          .from('time_entries')
          .delete()
          .eq('id', existing.id);
      }
    }

    closeEditTimeModal();
    loadWeekData();
  };

  const saveNote = async () => {
    if (!selectedDate) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const datesToUpdate = [selectedDate];

    if (copyToWeek) {
      const selectedDateObj = new Date(selectedDate);
      const dayOfWeek = selectedDateObj.getDay();

      const weekDates = getWeekDates();
      weekDates.forEach((date, index) => {
        const dateStr = date.toISOString().split('T')[0];
        if (index < 5 && dateStr !== selectedDate) {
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
    loadWeekData();
  };

  const loadWeekData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const weekDates = getWeekDates();
    const startDate = weekDates[0].toISOString().split('T')[0];
    const endDate = weekDates[6].toISOString().split('T')[0];

    const { data, error } = await supabase
      .from('time_entries')
      .select('*')
      .eq('user_id', user.id)
      .gte('date', startDate)
      .lte('date', endDate)
      .not('end_time', 'is', null);

    if (error) {
      console.error('Error loading week data:', error);
      return;
    }

    const { data: notesData } = await supabase
      .from('daily_notes')
      .select('*')
      .eq('user_id', user.id)
      .gte('date', startDate)
      .lte('date', endDate);

    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    const totals: DayTotal[] = weekDates.map((date, index) => {
      const dateStr = date.toISOString().split('T')[0];
      const dayEntries = (data as TimeEntry[]).filter(entry => entry.date === dateStr);
      const dayNote = (notesData as DailyNote[] || []).find(note => note.date === dateStr);

      const norm = dayEntries
        .filter(e => e.time_type === 'norm')
        .reduce((sum, e) => sum + e.duration_seconds, 0);

      const drive = dayEntries
        .filter(e => e.time_type === 'drive')
        .reduce((sum, e) => sum + e.duration_seconds, 0);

      const overtime = dayEntries
        .filter(e => e.time_type === 'overtime')
        .reduce((sum, e) => sum + e.duration_seconds, 0);

      return {
        date: dateStr,
        dayName: dayNames[index],
        norm,
        drive,
        overtime,
        total: norm + drive + overtime,
        networkNumber: dayNote?.network_number || '',
        noteText: dayNote?.note_text || ''
      };
    });

    setWeekData(totals);
  };

  const generateCSV = (timeEntries: TimeEntry[], dailyNotes: DailyNote[]) => {
    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const weekDates = getWeekDates();
    const dates = weekDates.map(d => d.toISOString().split('T')[0]);
    const weekNumber = getWeekNumber(weekDates[0]);

    const lines = [
      `Week ${weekNumber}`,
      '',
      'Date,Day,Norm Time (hours),Drive Time (hours),Overtime (hours),Total (hours),Network Number,Notes'
    ];

    for (let i = 0; i < dates.length; i++) {
      const date = dates[i];
      const dayName = dayNames[i];

      const dayEntries = timeEntries.filter(entry => entry.date === date);
      const dayNote = dailyNotes.find(note => note.date === date);

      const normSeconds = dayEntries
        .filter(e => e.time_type === 'norm')
        .reduce((sum, e) => sum + e.duration_seconds, 0);

      const driveSeconds = dayEntries
        .filter(e => e.time_type === 'drive')
        .reduce((sum, e) => sum + e.duration_seconds, 0);

      const overtimeSeconds = dayEntries
        .filter(e => e.time_type === 'overtime')
        .reduce((sum, e) => sum + e.duration_seconds, 0);

      const totalSeconds = normSeconds + driveSeconds + overtimeSeconds;

      const norm = (normSeconds / 3600).toFixed(2);
      const drive = (driveSeconds / 3600).toFixed(2);
      const overtime = (overtimeSeconds / 3600).toFixed(2);
      const total = (totalSeconds / 3600).toFixed(2);

      const networkNumber = dayNote?.network_number || '';
      const noteText = dayNote?.note_text || '';

      lines.push(
        `${date},${dayName},${norm},${drive},${overtime},${total},"${networkNumber}","${noteText}"`
      );
    }

    return lines.join('\n');
  };

  const handleDownloadCSV = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      alert('Please log in to download reports');
      return;
    }

    const weekDates = getWeekDates();
    const startDate = weekDates[0].toISOString().split('T')[0];
    const endDate = weekDates[6].toISOString().split('T')[0];

    const { data: timeEntries } = await supabase
      .from('time_entries')
      .select('*')
      .eq('user_id', user.id)
      .gte('date', startDate)
      .lte('date', endDate)
      .not('end_time', 'is', null);

    const { data: dailyNotes } = await supabase
      .from('daily_notes')
      .select('*')
      .eq('user_id', user.id)
      .gte('date', startDate)
      .lte('date', endDate);

    const csv = generateCSV(timeEntries || [], dailyNotes || []);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `weekly-report-${startDate}-to-${endDate}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleEmailReport = async () => {
    setIsSendingEmail(true);
    try {
      const weekDates = getWeekDates();
      const startDate = weekDates[0].toISOString().split('T')[0];
      const endDate = weekDates[6].toISOString().split('T')[0];

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        alert('Please log in to send reports');
        return;
      }

      console.log('Calling function with dates:', { startDate, endDate });

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-weekly-report`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
          'Apikey': import.meta.env.VITE_SUPABASE_ANON_KEY
        },
        body: JSON.stringify({ startDate, endDate })
      });

      console.log('Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error response:', errorText);
        alert(`Failed to send report: ${errorText}`);
        setIsSendingEmail(false);
        return;
      }

      const data = await response.json();
      console.log('Response data:', data);

      if (data?.error) {
        if (data.csv) {
          const blob = new Blob([data.csv], { type: 'text/csv' });
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `weekly-report-${startDate}-to-${endDate}.csv`;
          a.click();
          window.URL.revokeObjectURL(url);
          alert('Email service not configured. CSV downloaded instead.');
        } else {
          alert('Error: ' + data.error);
        }
      } else {
        alert(data.message || 'Weekly report sent to your email!');
      }
    } catch (error) {
      console.error('Error sending report:', error);
      alert('Failed to send report. Please try again.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const currentWeekNumber = getWeekNumber(getWeekDates()[0]);

  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <div className="flex items-center justify-between mb-4 bg-black rounded-lg p-4">
        <div className="flex items-center gap-3">
          <Calendar className="w-5 h-5 text-yellow-400" />
          <div>
            <h2 className="text-xl font-bold text-yellow-400">This Week</h2>
            <p className="text-sm text-yellow-400">Week {currentWeekNumber}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleDownloadCSV}
            className="flex items-center gap-2 px-4 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            Download Report
          </button>
          <button
            onClick={handleEmailReport}
            disabled={isSendingEmail}
            className="flex items-center gap-2 px-4 py-2 bg-gray-600 hover:bg-gray-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white rounded font-medium transition-colors"
          >
            <Mail className="w-4 h-4" />
            {isSendingEmail ? 'Sending...' : 'Email Report'}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {weekData.map((day) => (
          <div
            key={day.date}
            className="bg-gray-700 rounded-lg p-3"
          >
            <div className="flex justify-between items-start mb-2">
              <div>
                <div className="font-semibold text-white">{day.dayName}</div>
                <div className="text-sm text-gray-400">{formatDate(day.date)}</div>
              </div>
              <div className="text-right">
                <div className="font-bold text-white">{formatTime(day.total)}</div>
                <div className="text-xs text-gray-400">Total</div>
              </div>
            </div>

            {(day.norm > 0 || day.drive > 0 || day.overtime > 0) && (
              <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-gray-600">
                <div>
                  <div className="text-xs text-gray-400">Norm</div>
                  <div className="text-sm font-semibold text-green-400">{formatTime(day.norm)}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Drive</div>
                  <div className="text-sm font-semibold text-blue-400">{formatTime(day.drive)}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Overtime</div>
                  <div className="text-sm font-semibold text-orange-400">{formatTime(day.overtime)}</div>
                </div>
              </div>
            )}

            {(day.networkNumber || day.noteText) && (
              <div className="mt-2 pt-2 border-t border-gray-600">
                <div className="text-xs text-gray-400 mb-1">Network Info</div>
                <div className="text-sm text-white">
                  {day.networkNumber && <span className="font-semibold">{day.networkNumber}</span>}
                  {day.networkNumber && day.noteText && <span className="mx-1">-</span>}
                  {day.noteText && <span>{day.noteText}</span>}
                </div>
              </div>
            )}

            <div className="flex gap-2 mt-2">
              <button
                onClick={() => openEditTimeModal(day.date, day.norm, day.drive, day.overtime)}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded text-sm transition-colors"
              >
                <Edit2 className="w-4 h-4" />
                Edit Time
              </button>
              <button
                onClick={() => openNoteModal(day.date, day.networkNumber || '', day.noteText || '')}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm transition-colors"
              >
                <FileText className="w-4 h-4" />
                {day.networkNumber || day.noteText ? 'Edit Note' : 'Add Note'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {showNoteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4">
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
                  id="copyToWeek"
                  checked={copyToWeek}
                  onChange={(e) => setCopyToWeek(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-blue-600 focus:ring-2 focus:ring-blue-500"
                />
                <label htmlFor="copyToWeek" className="text-sm text-gray-300">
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

      {showEditTimeModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-lg p-6 max-w-md w-full">
            <h3 className="text-xl font-bold text-white mb-4">Edit Time for {formatDate(editTimeDate)}</h3>

            <div className="space-y-4">
              <div className="border-l-4 border-green-500 pl-3">
                <label className="block text-sm font-medium text-green-400 mb-2">
                  Norm Time
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">Start</label>
                    <input
                      type="time"
                      value={normStartTime}
                      onChange={(e) => setNormStartTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:border-green-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">End</label>
                    <input
                      type="time"
                      value={normEndTime}
                      onChange={(e) => setNormEndTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:border-green-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="border-l-4 border-blue-500 pl-3">
                <label className="block text-sm font-medium text-blue-400 mb-2">
                  Drive Time
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">Start</label>
                    <input
                      type="time"
                      value={driveStartTime}
                      onChange={(e) => setDriveStartTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">End</label>
                    <input
                      type="time"
                      value={driveEndTime}
                      onChange={(e) => setDriveEndTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="border-l-4 border-orange-500 pl-3">
                <label className="block text-sm font-medium text-orange-400 mb-2">
                  Overtime
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">Start</label>
                    <input
                      type="time"
                      value={overtimeStartTime}
                      onChange={(e) => setOvertimeStartTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">End</label>
                    <input
                      type="time"
                      value={overtimeEndTime}
                      onChange={(e) => setOvertimeEndTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-gray-700 text-white border border-gray-600 focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={closeEditTimeModal}
                className="flex-1 px-4 py-2 rounded-lg font-semibold transition-all text-white bg-gray-700 hover:bg-gray-600 flex items-center justify-center gap-2"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
              <button
                onClick={saveEditedTime}
                className="flex-1 px-4 py-2 rounded-lg font-semibold transition-all text-white bg-blue-600 hover:bg-blue-700 flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
