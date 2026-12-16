import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Modal,
  Platform,
  PermissionsAndroid,
  ActivityIndicator,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import DualAxisChart from '../../../components/DualAxisChart';
import CustomerHeader from '../../../components/CustomerHeader';
import { SkeletonLoader } from '../../../components';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchSalesReport,
  clearSalesReport,
} from '../../../redux/slices/salesReportSlice';
import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { showAlert } from '../../../components/AppAlert';

const SalesReportScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { salesReport, loading} = useSelector(state => state.salesReport);

  const [showDateModal, setShowDateModal] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedRange, setSelectedRange] = useState('Last 30 Days');
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [tempStartDate, setTempStartDate] = useState(new Date());
  const [tempEndDate, setTempEndDate] = useState(new Date());
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [lastGeneratedFile, setLastGeneratedFile] = useState(null);

  // Set default date range (last 30 days)
  useEffect(() => {
    const today = new Date();
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(today.getDate() - 30);

    const startDateStr = thirtyDaysAgo.toISOString().split('T')[0];
    const endDateStr = today.toISOString().split('T')[0];

    setStartDate(startDateStr);
    setEndDate(endDateStr);
    setTempStartDate(thirtyDaysAgo);
    setTempEndDate(today);

    // Fetch initial data with proper date format
    fetchReportData(startDateStr, endDateStr);
  }, []);

  // Handle navigation focus to refresh data
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      if (startDate && endDate) {
        fetchReportData(startDate, endDate);
      }
    });
    return unsubscribe;
  }, [navigation, startDate, endDate]);

  // Format date for API (ensure YYYY-MM-DD format)
  const formatDateForAPI = (dateString) => {
    if (!dateString) return null;
    const date = new Date(dateString);
    return date.toISOString().split('T')[0];
  };

  const fetchReportData = (start, end) => {
    const formattedStart = formatDateForAPI(start);
    const formattedEnd = formatDateForAPI(end);

    dispatch(clearSalesReport());
    dispatch(fetchSalesReport({ start_date: formattedStart, end_date: formattedEnd }));
  };

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleRefreshData = () => {
    // Refresh with current date range
    if (startDate && endDate) {
      fetchReportData(startDate, endDate);
    }
  };

  // Get the best available file path for saving files
  const getFileSavePath = async (fileName) => {
    if (Platform.OS === 'android') {
      // Always try Downloads first for better user experience
      try {
        const downloadPath = `${RNFS.DownloadDirectoryPath}/${fileName}`;
        return downloadPath;
      } catch (error) {
        return `${RNFS.DocumentDirectoryPath}/${fileName}`;
      }
    } else {
      // iOS - use Documents directory
      return `${RNFS.DocumentDirectoryPath}/${fileName}`;
    }
  };

  // Ensure directory exists before saving file
  const ensureDirectoryExists = async (filePath) => {
    try {
      const directory = filePath.substring(0, filePath.lastIndexOf('/'));
      const exists = await RNFS.exists(directory);
      if (!exists) {
        await RNFS.mkdir(directory);
      }
    } catch (error) {
      throw new Error(`Failed to create directory: ${error.message}`);
    }
  };

  // Check if Downloads directory is accessible
  const checkDownloadsAccess = async () => {
    try {
      const downloadPath = RNFS.DownloadDirectoryPath;
      // Try to list contents to check access
      const contents = await RNFS.readDir(downloadPath);
      return true;
    } catch (error) {
      return false;
    }
  };

  // Request storage permissions for file operations
  const requestStoragePermission = async () => {
    if (Platform.OS === 'android') {
      try {
        const androidVersion = Platform.Version;
        // For Android 13+ (API 33+)
        if (androidVersion >= 33) {
          try {
            const manageStorageGranted = await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
              {
                title: 'Storage Permission',
                message: 'This app needs access to storage to save PDF and Excel files to your Downloads folder.',
                buttonNeutral: 'Ask Me Later',
                buttonNegative: 'Cancel',
                buttonPositive: 'OK',
              },
            );
            if (manageStorageGranted === PermissionsAndroid.RESULTS.GRANTED) {
              return true;
            }
          } catch (error) {
            console.log('MANAGE_EXTERNAL_STORAGE not available, trying other permissions');
          }

          // Request media permissions for Android 13+
          const mediaPermissions = [
            PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES,
            PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO,
            PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO,
          ];

          const mediaResults = await PermissionsAndroid.requestMultiple(mediaPermissions);
          // Check if at least one media permission is granted
          const hasMediaPermission = Object.values(mediaResults).some(
            result => result === PermissionsAndroid.RESULTS.GRANTED
          );

          return hasMediaPermission;
        } else {
          // For Android 12 and below, request WRITE_EXTERNAL_STORAGE
          const writeStorageGranted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
            {
              title: 'Storage Permission',
              message: 'This app needs access to storage to save PDF and Excel files to your Downloads folder.',
              buttonNeutral: 'Ask Me Later',
              buttonNegative: 'Cancel',
              buttonPositive: 'OK',
            },
          );
          return writeStorageGranted === PermissionsAndroid.RESULTS.GRANTED;
        }
      } catch (err) {
        console.error('Storage permission error:', err);
        return false;
      }
    }
    return true;
  };

  // Generate PDF content
  const generatePDFContent = () => {
    const totalOrders = salesReport?.total_orders || 0;
    const totalRevenue = salesReport?.total_revenue || 0;

    let content = `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h1 style="color: #019a34; text-align: center; margin-bottom: 30px;">Sales Report</h1>
        
        <div style="margin-bottom: 20px;">
          <h3>Report Period</h3>
          <p><strong>From:</strong> ${formatDate(startDate)}</p>
          <p><strong>To:</strong> ${formatDate(endDate)}</p>
        </div>
        
        <div style="margin-bottom: 30px;">
          <h3>Summary</h3>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <tr style="background-color: #f8f9fa;">
              <td style="padding: 10px; border: 1px solid #ddd;"><strong>Total Orders</strong></td>
              <td style="padding: 10px; border: 1px solid #ddd;">${totalOrders}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border: 1px solid #ddd;"><strong>Total Revenue</strong></td>
              <td style="padding: 10px; border: 1px solid #ddd;">₹${totalRevenue}</td>
            </tr>
          </table>
        </div>
    `;

    // Add top vegetables if available
    if (salesReport?.top_vegetables && salesReport.top_vegetables.length > 0) {
      content += `
        <div style="margin-bottom: 30px;">
          <h3>Top Vegetables Sold</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr style="background-color: #019a34; color: white;">
              <th style="padding: 10px; border: 1px solid #ddd;">Vegetable</th>
              <th style="padding: 10px; border: 1px solid #ddd;">Quantity Sold</th>
              <th style="padding: 10px; border: 1px solid #ddd;">Total Earnings</th>
            </tr>
      `;

      salesReport.top_vegetables.forEach((vegetable, index) => {
        content += `
          <tr style="background-color: ${index % 2 === 0 ? '#f8f9fa' : 'white'};">
            <td style="padding: 10px; border: 1px solid #ddd;">${vegetable.name}</td>
            <td style="padding: 10px; border: 1px solid #ddd;">${vegetable.total_quantity} ${vegetable.unit_type}</td>
            <td style="padding: 10px; border: 1px solid #ddd;">₹${vegetable.total_earnings}</td>
          </tr>
        `;
      });

      content += `</table></div>`;
    }

    content += `
        <div style="margin-top: 40px; text-align: center; color: #666; font-size: 12px;">
          <p>Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}</p>
        </div>
      </div>
    `;

    return content;
  };

  // Generate Excel data
  const generateExcelData = () => {
    const totalOrders = salesReport?.total_orders || 0;
    const totalRevenue = salesReport?.total_revenue || 0;

    // Summary sheet
    const summaryData = [
      ['Sales Report Summary'],
      [''],
      ['Report Period', 'From', formatDate(startDate), 'To', formatDate(endDate)],
      [''],
      ['Total Orders', totalOrders],
      ['Total Revenue', `₹${totalRevenue}`],
      [''],
      ['Generated on', new Date().toLocaleDateString()],
    ];

    // Top vegetables sheet
    let vegetablesData = [['Top Vegetables Sold'], ['']];
    if (salesReport?.top_vegetables && salesReport.top_vegetables.length > 0) {
      vegetablesData.push(['Vegetable', 'Quantity Sold', 'Unit Type', 'Total Earnings']);
      salesReport.top_vegetables.forEach(vegetable => {
        vegetablesData.push([
          vegetable.name,
          vegetable.total_quantity,
          vegetable.unit_type,
          `₹${vegetable.total_earnings}`
        ]);
      });
    } else {
      vegetablesData.push(['No vegetable sales data available']);
    }

    return { summaryData, vegetablesData };
  };

  const handleExportPDF = async () => {
    if (!startDate || !endDate) {
      setErrorMessage('Please select a date range first');
      setShowErrorModal(true);
      return;
    }

    try {
      setIsExportingPDF(true);

      // Check current permission status first
      if (Platform.OS === 'android') {
        const androidVersion = Platform.Version;
        // Check basic storage permission
        try {
          const hasReadStorage = await PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE
          );
          if (androidVersion < 33) {
            const hasWriteStorage = await PermissionsAndroid.check(
              PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE
            );
          }
        } catch (error) {
          console.log('Error checking permissions:', error);
        }
      }

      // Request storage permission
      const hasPermission = await requestStoragePermission();
      if (!hasPermission) {
        setIsExportingPDF(false);
        setErrorMessage('Storage permission is required to save PDF files. Please grant permission in your device settings.\n\nGo to: Settings > Apps > VegetableMarket > Permissions > Storage');
        setShowErrorModal(true);
        return;
      }

      // Check Downloads access
      const downloadsAccessible = await checkDownloadsAccess();
      if (!downloadsAccessible) {
        console.log('Downloads not accessible, will use Documents directory');
      }

      // Generate PDF
      const pdf = new jsPDF();
      const content = generatePDFContent();

      // Create a simple PDF with text content
      pdf.setFontSize(20);
      pdf.setTextColor(1, 154, 52); // Green color
      pdf.text('Sales Report', 105, 20, { align: 'center' });

      pdf.setFontSize(12);
      pdf.setTextColor(0, 0, 0);
      pdf.text(`Report Period: ${formatDate(startDate)} to ${formatDate(endDate)}`, 20, 40);

      const totalOrders = salesReport?.total_orders || 0;
      const totalRevenue = salesReport?.total_revenue || 0;

      pdf.text(`Total Orders: ${totalOrders}`, 20, 60);
      pdf.text(`Total Revenue: ₹${totalRevenue}`, 20, 80);

      // Add top vegetables if available
      if (salesReport?.top_vegetables && salesReport.top_vegetables.length > 0) {
        pdf.text('Top Vegetables Sold:', 20, 110);
        let yPosition = 130;
        salesReport.top_vegetables.forEach((vegetable, index) => {
          if (yPosition > 250) {
            pdf.addPage();
            yPosition = 20;
          }
          pdf.text(`${index + 1}. ${vegetable.name} - ${vegetable.total_quantity} ${vegetable.unit_type} - ₹${vegetable.total_earnings}`, 20, yPosition);
          yPosition += 15;
        });
      }

      // Save PDF
      const fileName = `SalesReport_${startDate}_to_${endDate}.pdf`;
      const filePath = await getFileSavePath(fileName);

      // Ensure directory exists
      await ensureDirectoryExists(filePath);

      const pdfData = pdf.output('datauristring');
      const base64Data = pdfData.split(',')[1];

      await RNFS.writeFile(filePath, base64Data, 'base64');

      setIsExportingPDF(false);
      setLastGeneratedFile({ path: filePath, name: fileName });

      const saveLocation = filePath.includes('DownloadDirectoryPath')
        ? 'Downloads folder'
        : 'Documents folder';
      setSuccessMessage(`PDF report saved to ${saveLocation}: ${fileName}\n\nYou can find it in your ${saveLocation} or use the Share button to send it.`);
      setShowSuccessModal(true);

    } catch (error) {
      console.error('PDF export error:', error);
      setIsExportingPDF(false);

      let errorMessage = 'Failed to export PDF. ';
      if (error.message?.includes('permission')) {
        errorMessage += 'Please grant storage permission in your device settings and try again.';
      } else if (error.message?.includes('ENOENT')) {
        errorMessage += 'Unable to access storage. Please check your device storage and try again.';
      } else {
        errorMessage += 'Please try again or contact support if the issue persists.';
      }

      setErrorMessage(errorMessage);
      setShowErrorModal(true);
    }
  };

  const handleExportExcel = async () => {
    if (!startDate || !endDate) {
      setErrorMessage('Please select a date range first');
      setShowErrorModal(true);
      return;
    }

    try {
      setIsExportingExcel(true);

      // Request storage permission
      const hasPermission = await requestStoragePermission();
      if (!hasPermission) {
        setIsExportingExcel(false);
        setErrorMessage('Storage permission is required to save Excel files. Please grant permission in your device settings.\n\nGo to: Settings > Apps > VegetableMarket > Permissions > Storage');
        setShowErrorModal(true);
        return;
      }

      // Check Downloads access
      const downloadsAccessible = await checkDownloadsAccess();
      if (!downloadsAccessible) {
        console.log('Downloads not accessible, will use Documents directory');
      }

      // Generate Excel data
      const { summaryData, vegetablesData } = generateExcelData();

      // Create workbook
      const workbook = XLSX.utils.book_new();

      // Add summary sheet
      const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
      XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

      // Add vegetables sheet
      const vegetablesSheet = XLSX.utils.aoa_to_sheet(vegetablesData);
      XLSX.utils.book_append_sheet(workbook, vegetablesSheet, 'Top Vegetables');

      // Generate Excel file
      const excelBuffer = XLSX.write(workbook, { type: 'base64', bookType: 'xlsx' });

      // Save Excel file
      const fileName = `SalesReport_${startDate}_to_${endDate}.xlsx`;
      const filePath = await getFileSavePath(fileName);

      // Ensure directory exists
      await ensureDirectoryExists(filePath);

      await RNFS.writeFile(filePath, excelBuffer, 'base64');

      setIsExportingExcel(false);
      setLastGeneratedFile({ path: filePath, name: fileName });

      const saveLocation = filePath.includes('DownloadDirectoryPath')
        ? 'Downloads folder'
        : 'Documents folder';
      setSuccessMessage(`Excel report saved to ${saveLocation}: ${fileName}\n\nYou can find it in your ${saveLocation} or use the Share button to send it.`);
      setShowSuccessModal(true);

    } catch (error) {
      console.error('Excel export error:', error);
      setIsExportingExcel(false);

      let errorMessage = 'Failed to export Excel. ';
      if (error.message?.includes('permission')) {
        errorMessage += 'Please grant storage permission in your device settings and try again.';
      } else if (error.message?.includes('ENOENT')) {
        errorMessage += 'Unable to access storage. Please check your device storage and try again.';
      } else {
        errorMessage += 'Please try again or contact support if the issue persists.';
      }

      setErrorMessage(errorMessage);
      setShowErrorModal(true);
    }
  };

  // Share generated file
  const shareFile = async (filePath, fileName) => {
    try {
      // Check if file exists
      const fileExists = await RNFS.exists(filePath);

      if (!fileExists) {
        showAlert('Error', 'File not found. Please try generating the report again.');
        return;
      }

      const shareOptions = {
        title: 'Sales Report',
        message: `Here's the sales report: ${fileName}`,
        url: `file://${filePath}`,
        type: fileName.endsWith('.pdf') ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      };
      await Share.open(shareOptions);
    } catch (error) {
      showAlert('Share Error', 'Failed to share the file. Please try again.');
    }
  };

  const handleDateRangeSelect = (range) => {
    const today = new Date();
    let start, end;

    switch (range) {
      case 'Last 7 Days':
        start = new Date(today);
        start.setDate(today.getDate() - 7);
        break;
      case 'Last 30 Days':
        start = new Date(today);
        start.setDate(today.getDate() - 30);
        break;
      case 'Last 90 Days':
        start = new Date(today);
        start.setDate(today.getDate() - 90);
        break;
      default:
        start = new Date(today);
        start.setDate(today.getDate() - 30);
    }

    end = today;
    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
    setSelectedRange(range);
    setShowDateModal(false);

    fetchReportData(start.toISOString().split('T')[0], end.toISOString().split('T')[0]);
  };

  const handleStartDateChange = (event, selectedDate) => {
    setShowStartDatePicker(false);
    if (selectedDate) {
      setTempStartDate(selectedDate);
    }
  };

  const handleEndDateChange = (event, selectedDate) => {
    setShowEndDatePicker(false);
    if (selectedDate) {
      setTempEndDate(selectedDate);
    }
  };

  const handleCustomDateSubmit = () => {
    const startDateStr = tempStartDate.toISOString().split('T')[0];
    const endDateStr = tempEndDate.toISOString().split('T')[0];

    setStartDate(startDateStr);
    setEndDate(endDateStr);
    setSelectedRange('Custom Range');
    setShowDateModal(false);
    fetchReportData(startDateStr, endDateStr);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const formatAmount = (value) => {
    const num = parseFloat(value) || 0;
    return num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  };

  const RANGES = [
    { key: 'Last 7 Days', label: '7 days' },
    { key: 'Last 30 Days', label: '30 days' },
    { key: 'Last 90 Days', label: '90 days' },
  ];

  const renderDateSelector = () => (
    <View style={styles.card}>
      <View style={styles.rangeRow}>
        {RANGES.map(range => {
          const active = selectedRange === range.key;
          return (
            <TouchableOpacity
              key={range.key}
              style={[styles.rangeChip, active && styles.rangeChipActive]}
              onPress={() => handleDateRangeSelect(range.key)}
              activeOpacity={0.8}
            >
              <Text style={[styles.rangeChipText, active && styles.rangeChipTextActive]}>{range.label}</Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          style={[styles.rangeChip, selectedRange === 'Custom Range' && styles.rangeChipActive]}
          onPress={() => setShowDateModal(true)}
          activeOpacity={0.8}
        >
          <Ionicons
            name="calendar-outline"
            size={p(13)}
            color={selectedRange === 'Custom Range' ? COLORS.white : COLORS.text}
          />
          <Text style={[styles.rangeChipText, selectedRange === 'Custom Range' && styles.rangeChipTextActive]}>Custom</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.periodRow}>
        <Ionicons name="time-outline" size={p(14)} color={COLORS.textMuted} />
        <Text style={styles.periodText}>
          {formatDate(startDate)} – {formatDate(endDate)}
        </Text>
      </View>

      <View style={styles.exportRow}>
        <TouchableOpacity
          style={[styles.exportButton, (isExportingPDF || isExportingExcel) && styles.disabled]}
          onPress={handleExportPDF}
          disabled={isExportingPDF || isExportingExcel}
          activeOpacity={0.8}
        >
          {isExportingPDF ? (
            <ActivityIndicator size="small" color={COLORS.red} />
          ) : (
            <Ionicons name="document-text-outline" size={p(16)} color={COLORS.red} />
          )}
          <Text style={[styles.exportText, { color: COLORS.red }]}>{isExportingPDF ? 'Exporting…' : 'Export PDF'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.exportButton, (isExportingPDF || isExportingExcel) && styles.disabled]}
          onPress={handleExportExcel}
          disabled={isExportingPDF || isExportingExcel}
          activeOpacity={0.8}
        >
          {isExportingExcel ? (
            <ActivityIndicator size="small" color={COLORS.green} />
          ) : (
            <Ionicons name="grid-outline" size={p(16)} color={COLORS.green} />
          )}
          <Text style={[styles.exportText, { color: COLORS.green }]}>{isExportingExcel ? 'Exporting…' : 'Export Excel'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderStatsCards = () => {
    const totalOrders = Number(salesReport?.total_orders) || 0;
    const totalRevenue = parseFloat(salesReport?.total_revenue) || 0;
    const avgOrder = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    return (
      <View style={styles.card}>
        <View style={styles.summaryTop}>
          <View style={styles.summaryIcon}>
            <Ionicons name="wallet-outline" size={p(18)} color={COLORS.green} />
          </View>
          <Text style={styles.summaryLabel}>Total revenue</Text>
          <Text style={styles.periodBadge}>{RANGES.find(r => r.key === selectedRange)?.label || 'Custom'}</Text>
        </View>
        <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>
          ₹{formatAmount(totalRevenue)}
        </Text>

        <View style={styles.summaryStats}>
          <View style={styles.summaryStat}>
            <View style={[styles.summaryStatIcon, { backgroundColor: '#FFF6E5' }]}>
              <Ionicons name="receipt-outline" size={p(15)} color="#D9822B" />
            </View>
            <View>
              <Text style={styles.summaryStatValue}>{totalOrders}</Text>
              <Text style={styles.summaryStatLabel}>Orders</Text>
            </View>
          </View>
          <View style={styles.summaryStat}>
            <View style={[styles.summaryStatIcon, { backgroundColor: '#E3F2FD' }]}>
              <Ionicons name="trending-up-outline" size={p(15)} color="#1565C0" />
            </View>
            <View>
              <Text style={styles.summaryStatValue}>₹{formatAmount(avgOrder.toFixed(0))}</Text>
              <Text style={styles.summaryStatLabel}>Avg. per order</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const CardHeader = ({ icon, title, subtitle }) => (
    <View style={styles.cardHeader}>
      <View style={styles.cardIcon}>
        <Ionicons name={icon} size={p(16)} color={COLORS.green} />
      </View>
      <View style={styles.flex1}>
        <Text style={styles.cardTitle}>{title}</Text>
        {subtitle ? <Text style={styles.cardSubtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );

  const renderChart = () => {
    const hasData = salesReport?.daily_revenue && salesReport?.daily_orders;
    const hasNonZeroData = hasData && (
      Object.values(salesReport.daily_revenue).some(val => Number(val) > 0) ||
      Object.values(salesReport.daily_orders).some(val => Number(val) > 0)
    );

    if (!hasData || !hasNonZeroData) {
      return (
        <View style={styles.card}>
          <CardHeader icon="analytics-outline" title="Sales trend" />
          <View style={styles.noDataContainer}>
            <View style={styles.noDataIcon}>
              <Ionicons name="bar-chart-outline" size={p(30)} color={COLORS.textLight} />
            </View>
            <Text style={styles.noDataText}>No sales in this period</Text>
            <Text style={styles.noDataSubtext}>Try a longer date range</Text>
          </View>
        </View>
      );
    }

    // Align both series by date (sorted), not by array position
    const allDates = Array.from(
      new Set([...Object.keys(salesReport.daily_revenue), ...Object.keys(salesReport.daily_orders)]),
    ).sort();

    // Like the web report: skip the empty days before the first sale,
    // keeping one zero day before it so the line rises from the baseline
    const firstActive = allDates.findIndex(
      (d) => Number(salesReport.daily_revenue[d]) > 0 || Number(salesReport.daily_orders[d]) > 0,
    );
    const dates = allDates.slice(Math.max(0, firstActive - 1));

    const labels = dates.map((date) => {
      const d = new Date(date);
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    });
    const revenueValues = dates.map((d) => Number(salesReport.daily_revenue[d]) || 0);
    const orderValues = dates.map((d) => Number(salesReport.daily_orders[d]) || 0);

    return (
      <View style={styles.card}>
        <CardHeader
          icon="analytics-outline"
          title="Sales trend"
          subtitle="Revenue and orders per day"
        />
        <DualAxisChart
          labels={labels}
          left={{ label: 'Revenue (₹)', color: COLORS.green, values: revenueValues, prefix: '₹' }}
          right={{ label: 'Orders', color: '#D9822B', values: orderValues }}
        />
      </View>
    );
  };

  const renderTopVegetables = () => {
    const items = salesReport?.top_vegetables || [];
    const maxEarnings = Math.max(...items.map(v => parseFloat(v.total_earnings) || 0), 1);

    return (
      <View style={styles.card}>
        <CardHeader icon="trophy-outline" title="Top vegetables" subtitle={items.length ? 'By earnings in this period' : undefined} />
        {items.length > 0 ? (
          items.map((vegetable, index) => {
            const earnings = parseFloat(vegetable.total_earnings) || 0;
            return (
              <View key={index} style={[styles.vegRow, index > 0 && styles.vegRowBorder]}>
                <View style={[styles.rankBadge, index === 0 && styles.rankBadgeFirst]}>
                  <Text style={[styles.rankText, index === 0 && styles.rankTextFirst]}>{index + 1}</Text>
                </View>
                <View style={styles.flex1}>
                  <View style={styles.vegTop}>
                    <Text style={styles.vegetableName} numberOfLines={1}>{vegetable.name}</Text>
                    <Text style={styles.vegetableEarnings}>₹{formatAmount(earnings)}</Text>
                  </View>
                  <Text style={styles.vegetableQuantity}>
                    {vegetable.total_quantity} {vegetable.unit_type} sold
                  </Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${Math.max(4, (earnings / maxEarnings) * 100)}%` }]} />
                  </View>
                </View>
              </View>
            );
          })
        ) : (
          <View style={styles.noDataContainer}>
            <View style={styles.noDataIcon}>
              <Ionicons name="leaf-outline" size={p(28)} color={COLORS.textLight} />
            </View>
            <Text style={styles.noDataText}>No vegetables sold yet</Text>
          </View>
        )}
      </View>
    );
  };

  const formatPickerDate = (date) =>
    date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const renderDateModal = () => (
    <Modal visible={showDateModal} transparent animationType="slide" onRequestClose={() => setShowDateModal(false)}>
      <View style={styles.modalOverlay}>
        <TouchableOpacity style={styles.flex1} activeOpacity={1} onPress={() => setShowDateModal(false)} />
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Custom date range</Text>
            <TouchableOpacity onPress={() => setShowDateModal(false)} hitSlop={8}>
              <Ionicons name="close" size={p(22)} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={styles.dateInputs}>
            <View style={styles.flex1}>
              <Text style={styles.dateInputLabel}>From</Text>
              <TouchableOpacity style={styles.datePickerButton} onPress={() => setShowStartDatePicker(true)} activeOpacity={0.8}>
                <Ionicons name="calendar-outline" size={p(16)} color={COLORS.green} />
                <Text style={styles.datePickerText}>{formatPickerDate(tempStartDate)}</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.flex1}>
              <Text style={styles.dateInputLabel}>To</Text>
              <TouchableOpacity style={styles.datePickerButton} onPress={() => setShowEndDatePicker(true)} activeOpacity={0.8}>
                <Ionicons name="calendar-outline" size={p(16)} color={COLORS.green} />
                <Text style={styles.datePickerText}>{formatPickerDate(tempEndDate)}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity style={styles.applyButton} onPress={handleCustomDateSubmit} activeOpacity={0.85}>
            <Text style={styles.applyButtonText}>Apply</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  const renderSkeletonLoader = () => (
    <View style={styles.content}>
      <SkeletonLoader height={p(110)} width="100%" borderRadius={p(16)} />
      <SkeletonLoader height={p(130)} width="100%" borderRadius={p(18)} />
      <SkeletonLoader height={p(260)} width="100%" borderRadius={p(16)} />
      <View style={styles.skeletonCard}>
        {[1, 2, 3].map((index) => (
          <View key={index} style={styles.skeletonRow}>
            <SkeletonLoader height={p(28)} width={p(28)} borderRadius={p(14)} />
            <View style={styles.skeletonLines}>
              <SkeletonLoader height={p(14)} width="60%" borderRadius={p(4)} />
              <SkeletonLoader height={p(8)} width="100%" borderRadius={p(4)} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Sales Report"
        showBackButton={true}
        showNotification={true}
        onBackPress={() => navigation.goBack()}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      {loading ? (
        renderSkeletonLoader()
      ) : (
        <ScrollView style={styles.flex1} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {renderDateSelector()}
          {renderStatsCards()}
          {renderChart()}
          {renderTopVegetables()}
        </ScrollView>
      )}

      {renderDateModal()}

      {showStartDatePicker && (
        <DateTimePicker
          value={tempStartDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleStartDateChange}
          maximumDate={new Date()}
        />
      )}

      {showEndDatePicker && (
        <DateTimePicker
          value={tempEndDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleEndDateChange}
          maximumDate={new Date()}
        />
      )}

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Export Complete!"
        message={successMessage}
        buttonText="OK"
        onButtonPress={() => setShowSuccessModal(false)}
        showSecondaryButton={!!lastGeneratedFile}
        secondaryButtonText="Share"
        onSecondaryButtonPress={lastGeneratedFile ? () => {
          shareFile(lastGeneratedFile.path, lastGeneratedFile.name);
          setShowSuccessModal(false);
        } : undefined}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Export Failed"
        message={errorMessage}
        buttonText="OK"
        onButtonPress={() => setShowErrorModal(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(28), gap: p(14) },
  disabled: { opacity: 0.6 },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: p(12) },
  cardIcon: {
    width: p(32),
    height: p(32),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  cardTitle: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  cardSubtitle: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: -p(2) },

  // Range + export
  rangeRow: { flexDirection: 'row', gap: p(6) },
  rangeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(4),
    height: p(36),
    borderRadius: p(10),
    backgroundColor: COLORS.bg,
  },
  rangeChipActive: { backgroundColor: COLORS.green },
  rangeChipText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  rangeChipTextActive: { color: COLORS.white },
  periodRow: { flexDirection: 'row', alignItems: 'center', gap: p(6), marginTop: p(12) },
  periodText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  exportRow: {
    flexDirection: 'row',
    gap: p(10),
    marginTop: p(12),
    paddingTop: p(12),
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  exportButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(40),
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  exportText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold' },

  // Summary
  summaryTop: { flexDirection: 'row', alignItems: 'center' },
  summaryIcon: {
    width: p(32),
    height: p(32),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  summaryLabel: { flex: 1, fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  periodBadge: {
    fontSize: p(11),
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    backgroundColor: COLORS.yellow,
    borderRadius: p(20),
    paddingHorizontal: p(10),
    paddingVertical: p(3),
    overflow: 'hidden',
  },
  summaryValue: {
    fontSize: p(30),
    lineHeight: p(38),
    fontFamily: 'Poppins-Bold',
    color: COLORS.text,
    marginTop: p(10),
  },
  summaryStats: { flexDirection: 'row', gap: p(10), marginTop: p(14) },
  summaryStat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
    padding: p(10),
  },
  summaryStatIcon: {
    width: p(32),
    height: p(32),
    borderRadius: p(16),
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryStatValue: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  summaryStatLabel: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Chart
  noDataContainer: { alignItems: 'center', paddingVertical: p(24) },
  noDataIcon: {
    width: p(60),
    height: p(60),
    borderRadius: p(30),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noDataText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginTop: p(10) },
  noDataSubtext: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Top vegetables
  vegRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: p(10) },
  vegRowBorder: { borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  rankBadge: {
    width: p(28),
    height: p(28),
    borderRadius: p(14),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(12),
  },
  rankBadgeFirst: { backgroundColor: COLORS.yellow },
  rankText: { fontSize: p(12), fontFamily: 'Poppins-Bold', color: COLORS.textMuted },
  rankTextFirst: { color: COLORS.text },
  vegTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  vegetableName: { flex: 1, fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginRight: p(8) },
  vegetableEarnings: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.green },
  vegetableQuantity: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  barTrack: { height: p(6), borderRadius: p(3), backgroundColor: COLORS.bg, marginTop: p(6), overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: p(3), backgroundColor: COLORS.green },

  // Custom range sheet
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: p(22),
    borderTopRightRadius: p(22),
    paddingHorizontal: p(18),
    paddingTop: p(10),
    paddingBottom: p(24),
  },
  sheetHandle: {
    alignSelf: 'center',
    width: p(40),
    height: p(4),
    borderRadius: p(2),
    backgroundColor: '#DDD',
    marginBottom: p(12),
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: p(16) },
  sheetTitle: { fontSize: p(17), fontFamily: 'Poppins-Bold', color: COLORS.text },
  dateInputs: { flexDirection: 'row', gap: p(12) },
  dateInputLabel: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted, marginBottom: p(6) },
  datePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
    height: p(46),
    borderRadius: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: p(12),
  },
  datePickerText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  applyButton: {
    height: p(48),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: p(20),
  },
  applyButtonText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },

  // Skeleton
  skeletonCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
    gap: p(14),
  },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: p(12) },
  skeletonLines: { flex: 1, gap: p(6) },
});

export default SalesReportScreen;
