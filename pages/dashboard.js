import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import styles from '../styles/Dashboard.module.css';

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [refreshInterval, setRefreshInterval] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    
    if (!token) {
      router.push('/login');
      return;
    }

    fetchUserData(token);
    fetchAnalytics(token);

    const interval = setInterval(() => {
      fetchAnalytics(token);
    }, 30000);

    setRefreshInterval(interval);

    return () => {
      if (interval) clearInterval(interval);
    };
  }, []);

  const fetchUserData = async (token) => {
    try {
      const userId = JSON.parse(atob(token.split('.')[1])).userId;
      const response = await fetch(`/api/users/${userId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch user data');
      }

      const data = await response.json();
      setUser(data.user);
    } catch (err) {
      setError('Failed to load user data');
      console.error('User fetch error:', err);
    }
  };

  const fetchAnalytics = async (token) => {
    try {
      const response = await fetch('/api/analytics', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch analytics');
      }

      const data = await response.json();
      setAnalytics(data);
      setLoading(false);
    } catch (err) {
      setError('Failed to load analytics');
      setLoading(false);
      console.error('Analytics fetch error:', err);
    }
  };

  const handleLogout = async () => {
    try {
      const token = localStorage.getItem('authToken');
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      localStorage.removeItem('authToken');
      router.push('/');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const formatNumber = (num) => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  };

  const calculateGrowth = (current, previous) => {
    if (!previous || previous === 0) return 0;
    return ((current - previous) / previous * 100).toFixed(1);
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <Head>
          <title>Dashboard - Loading...</title>
        </Head>
        <div className={styles.loader}>
          <div className={styles.spinner}></div>
          <p>Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <Head>
          <title>Dashboard - Error</title>
        </Head>
        <div className={styles.error}>
          <h2>Error</h2>
          <p>{error}</p>
          <button onClick={() => router.push('/')}>Go Home</button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <Head>
        <title>Dashboard - {user?.name || 'User'}</title>
        <meta name="description" content="User dashboard with analytics" />
      </Head>

      <header className={styles.header}>
        <div className={styles.headerContent}>
          <h1>Dashboard</h1>
          <div className={styles.userInfo}>
            <span>Welcome, {user?.name || 'User'}</span>
            <button onClick={handleLogout} className={styles.logoutBtn}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <nav className={styles.tabs}>
        <button 
          className={activeTab === 'overview' ? styles.activeTab : styles.tab}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button 
          className={activeTab === 'analytics' ? styles.activeTab : styles.tab}
          onClick={() => setActiveTab('analytics')}
        >
          Analytics
        </button>
        <button 
          className={activeTab === 'profile' ? styles.activeTab : styles.tab}
          onClick={() => setActiveTab('profile')}
        >
          Profile
        </button>
        <button 
          className={activeTab === 'settings' ? styles.activeTab : styles.tab}
          onClick={() => setActiveTab('settings')}
        >
          Settings
        </button>
      </nav>

      <main className={styles.main}>
        {activeTab === 'overview' && (
          <div className={styles.overview}>
            <h2>Overview</h2>
            
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <h3>Total Users</h3>
                <p className={styles.statValue}>
                  {formatNumber(analytics?.users?.total || 0)}
                </p>
                <span className={styles.statChange}>
                  +{calculateGrowth(analytics?.users?.total || 0, 100)}%
                </span>
              </div>

              <div className={styles.statCard}>
                <h3>Active Sessions</h3>
                <p className={styles.statValue}>
                  {formatNumber(analytics?.sessions?.active || 0)}
                </p>
                <span className={styles.statChange}>
                  {analytics?.sessions?.active > 0 ? 'Live' : 'Idle'}
                </span>
              </div>

              <div className={styles.statCard}>
                <h3>Login Success Rate</h3>
                <p className={styles.statValue}>
                  {analytics?.counters?.successfulLogins && analytics?.counters?.failedLogins
                    ? (analytics.counters.successfulLogins / 
                       (analytics.counters.successfulLogins + analytics.counters.failedLogins) * 100).toFixed(1)
                    : 0}%
                </p>
                <span className={styles.statChange}>
                  {analytics?.counters?.successfulLogins || 0} successful
                </span>
              </div>

              <div className={styles.statCard}>
                <h3>New Signups</h3>
                <p className={styles.statValue}>
                  {formatNumber(analytics?.counters?.signups || 0)}
                </p>
                <span className={styles.statChange}>
                  Today
                </span>
              </div>
            </div>

            <div className={styles.recentActivity}>
              <h3>System Health</h3>
              <div className={styles.healthIndicators}>
                <div className={styles.healthItem}>
                  <span className={styles.healthDot} style={{backgroundColor: '#10b981'}}></span>
                  <span>API Status: Operational</span>
                </div>
                <div className={styles.healthItem}>
                  <span className={styles.healthDot} style={{backgroundColor: '#10b981'}}></span>
                  <span>Database: Connected</span>
                </div>
                <div className={styles.healthItem}>
                  <span className={styles.healthDot} style={{backgroundColor: '#f59e0b'}}></span>
                  <span>Response Time: 120ms</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className={styles.analytics}>
            <h2>Detailed Analytics</h2>
            
            <div className={styles.chartContainer}>
              <h3>User Growth Trend</h3>
              <div className={styles.chart}>
                <div className={styles.chartBar} style={{height: '60%'}}>
                  <span>Mon</span>
                </div>
                <div className={styles.chartBar} style={{height: '75%'}}>
                  <span>Tue</span>
                </div>
                <div className={styles.chartBar} style={{height: '80%'}}>
                  <span>Wed</span>
                </div>
                <div className={styles.chartBar} style={{height: '90%'}}>
                  <span>Thu</span>
                </div>
                <div className={styles.chartBar} style={{height: '85%'}}>
                  <span>Fri</span>
                </div>
                <div className={styles.chartBar} style={{height: '95%'}}>
                  <span>Sat</span>
                </div>
                <div className={styles.chartBar} style={{height: '100%'}}>
                  <span>Sun</span>
                </div>
              </div>
            </div>

            <div className={styles.metricsTable}>
              <h3>Key Metrics</h3>
              <table>
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>Value</th>
                    <th>Change</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Active Users</td>
                    <td>{analytics?.counters?.activeUsers || 0}</td>
                    <td className={styles.positive}>+12%</td>
                  </tr>
                  <tr>
                    <td>Verified Accounts</td>
                    <td>{analytics?.users?.verified || 0}</td>
                    <td className={styles.positive}>+8%</td>
                  </tr>
                  <tr>
                    <td>Failed Logins</td>
                    <td>{analytics?.counters?.failedLogins || 0}</td>
                    <td className={styles.negative}>-5%</td>
                  </tr>
                  <tr>
                    <td>Total Sessions</td>
                    <td>{analytics?.sessions?.total || 0}</td>
                    <td className={styles.positive}>+15%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <div className={styles.profile}>
            <h2>Profile Information</h2>
            
            <div className={styles.profileCard}>
              <div className={styles.profileField}>
                <label>Name</label>
                <p>{user?.name || 'Not set'}</p>
              </div>
              
              <div className={styles.profileField}>
                <label>Email</label>
                <p>{user?.email || 'Not set'}</p>
              </div>
              
              <div className={styles.profileField}>
                <label>Account Created</label>
                <p>{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Unknown'}</p>
              </div>
              
              <div className={styles.profileField}>
                <label>Last Login</label>
                <p>{user?.lastLogin ? new Date(user.lastLogin).toLocaleString() : 'First login'}</p>
              </div>
              
              <div className={styles.profileField}>
                <label>Email Verified</label>
                <p>{user?.emailVerified ? 'Yes' : 'No'}</p>
              </div>
              
              <div className={styles.profileField}>
                <label>Account Status</label>
                <p>{user?.isActive ? 'Active' : 'Inactive'}</p>
              </div>
            </div>

            <button className={styles.editProfileBtn}>
              Edit Profile
            </button>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className={styles.settings}>
            <h2>Settings</h2>
            
            <div className={styles.settingsSection}>
              <h3>Security</h3>
              <div className={styles.settingItem}>
                <label>
                  <input type="checkbox" defaultChecked />
                  Two-factor authentication
                </label>
              </div>
              <div className={styles.settingItem}>
                <label>
                  <input type="checkbox" defaultChecked />
                  Email notifications for logins
                </label>
              </div>
              <div className={styles.settingItem}>
                <label>
                  <input type="checkbox" />
                  Require password for sensitive actions
                </label>
              </div>
            </div>

            <div className={styles.settingsSection}>
              <h3>Preferences</h3>
              <div className={styles.settingItem}>
                <label>
                  <input type="checkbox" defaultChecked />
                  Dark mode
                </label>
              </div>
              <div className={styles.settingItem}>
                <label>
                  <input type="checkbox" />
                  Compact view
                </label>
              </div>
              <div className={styles.settingItem}>
                <label>
                  <input type="checkbox" defaultChecked />
                  Show analytics on dashboard
                </label>
              </div>
            </div>

            <div className={styles.settingsSection}>
              <h3>Danger Zone</h3>
              <button className={styles.dangerBtn}>
                Delete Account
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}