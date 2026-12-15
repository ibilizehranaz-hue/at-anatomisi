% Author: Pasha van Bijlert (pasha.vanbijlert@naturalis.nl).
% Any errors in this current script are the responsibility of Pasha van
% Bijlert.
% This script is a very heavily modified version of the "example2DWalking.m"
% script which is included with OpenSim Moco. That script was originally written by Bryan Umberger, 
% based on a .cpp example written by Antoine Falisse.
% For help with the Moco / OpenSim api, we refer you to the Moco forums:
% https://simtk.org/plugins/phpBB/indexPhpbb.php?group_id=1815&pluginname=phpBB
% Please note that optimizations in Moco are not deterministic when run on
% different computers, so you may need to try several initial guesses or
% slightly reweight the cost function to acquire good solutions.

% The current script is based on the code example provided as supplementary materials to the paper
% Muscle-controlled physics simulations of the emu (a large running bird) resolve the grounded running paradox,
% by van Bijlert et al. (2024), currently out as pre-print: https://www.biorxiv.org/content/10.1101/2024.01.17.575928v1
% Those scripts were extended and modified to work for quadrupedal models for the current paper 
% "Muscle-driven predictive simulations of quadrupedal locomotion in the horse" (van Bijlert et al. 2024).
% If these scripts are helpful to you, please consider citing the above papers.


% This script performs a tracking simulation of the trot, by loading digitized joint kinematics from Back et al. 1995a & 1995b (10.1111/j.2042-3306.1995.tb03029.x  and 10.1111/j.2042-3306.1995.tb03030.x )
% The code accomplishes this using MocoTrackingGoal.
% Currently, only joint angles values are tracked, although the code is
% able to track angular velocities if desired.




tic
% Load the Moco libraries
import org.opensim.modeling.*;

vmax= 1.79;
vmax = 6.6;%L0/s
TC_exponent = 0.125;  %exponent for time constant scaling

dissipation = 0.1;

%% Where is the desired model?

model_dir = [fileparts(parent_dir) '/Models/'];  %model dir is two directories up
modelname = 'Equus_ferus_caballus_19D50M_ICB_v1'; %we load the 19D50M model and then immobilize the MTP joints

model = Model([model_dir modelname '.osim']);



for cost_func = 2
    
    if cost_func == 1;
        costtype = 'MCOTonly_';
    elseif cost_func == 2;
        costtype = 'fatigueMCOT';
    elseif cost_func == 3;
        costtype = 'fatigueonly';
    end
    
for m = 4 
for u= 6


vel_desired=  0.5*u 

    
directory = '/output directory/';
IG_directory = '/initial guess directory/'; 


modes = {'expMBDA_rigidtend_';'impMBDA_rigidtend_';'expMBDA_impTenDyn_';'impMBDA_impTenDyn_'};


type = ['TrotTrackSim_' modes{m} overhaul '_halfstr_vmax' num2str(vmax) '_' num2str(TC_exponent) '_' costtype num2str(dissipation) 'disp_']


%% fix joints
joints_to_fix = {'MTP'};



for j = 1:length(joints_to_fix)

    ModelFactory.replaceJointWithWeldJoint(model,[joints_to_fix{j} '_r'])
    ModelFactory.replaceJointWithWeldJoint(model,[joints_to_fix{j} '_l'])

end

model.finalizeConnections;
%% Remove muscles

muscles_to_removex2 = {}; %

for mm = 1 :length(muscles_to_removex2)
    muscle_name = [muscles_to_removex2{mm} '_r'];
    
    for f = 1:model.getForceSet.getSize()
    forcesetnames{f} = model.getForceSet.get(f-1).getName.char;
    end

    model.updForceSet.remove(find(strcmp(muscle_name,forcesetnames)) -1); %remove -1 because OpenSim starts counting at 0
    model.updForceSet.remove(find(strcmp(muscle_name,forcesetnames)) -2); %remove -2 for left side

end
model.finalizeConnections;
%% add muscle damping and retune selected muscles

for f = 0:(model.getForceSet.getSize -1)

    
    if contains(model.getForceSet.get(f).getConcreteClassName.char,'DeGroote')
        DGF = DeGrooteFregly2016Muscle.safeDownCast(model.updForceSet.get(f));
        DGF.set_fiber_damping(0.01);
        
       
        TC_scale = (model.getTotalMass(model.initSystem)/70)^(TC_exponent);
        DGF.set_activation_time_constant(DGF.get_activation_time_constant*TC_scale)
        DGF.set_deactivation_time_constant(DGF.get_deactivation_time_constant*TC_scale)
        
       
        DGF.setMaxContractionVelocity(vmax)
          
    end
    
end
model.finalizeConnections;


%% Low contact force dissipation

for ffff = 0:(model.getForceSet.getSize -1)
    force = model.updForceSet.get(ffff);
    name = model.getForceSet.get(ffff).getName.toCharArray';
    
    if (contains(name,'fore')|contains(name,'hind'))
        name;
        force = SmoothSphereHalfSpaceForce.safeDownCast(force);
        force.set_dissipation(dissipation)


    end
    
    model.finalizeConnections()
end


%% add limit forces

% coordinate_names = {'elbow_angle'};
% limits = [45 -10]; %upper angle lower angle in degrees
% 
% damping_factor = 1; %??
% transition_range = 10;% in degress
% 
% for clf = 1:length(coordinate_names)
%     
%     clf_r = CoordinateLimitForce([coordinate_names{clf} '_r'],4,limits(clf,1),4,limits(clf,2),damping_factor,transition_range,0);
%     clf_l = CoordinateLimitForce([coordinate_names{clf} '_l'],4,limits(clf,1),4,limits(clf,2),damping_factor,transition_range,0);
%     
%     model.addForce(clf_r);
%     model.addForce(clf_l);
% 
% end

model.finalizeConnections();






%% Define the optimal control problem
% ==================================
study = MocoStudy();
study.setName('gaitPrediction');

problem = study.updProblem();

DoF = model.getCoordinateSet.getSize;

n_muscles = model.getMuscles.getSize();

%% Add metabolics

modeltype = [num2str(DoF) 'D' num2str(n_muscles) 'M' 'Horse'];


slow_twitch_ratio = 0.5;
specific_tension = 300000; 
metabolics = Bhargava2004SmoothedMuscleMetabolics();

%metabolics = Umberger2010MuscleMetabolicsProbe()
metabolics.setName('metabolic_cost');
metabolics.set_use_smoothing(true);
metabolics.set_basal_coefficient(0.65);

for mm = 1:n_muscles
    muscle = model.getMuscles.get(mm-1);
    muscle_name = muscle.getName();

    metabolics.addMuscle(muscle_name, muscle,slow_twitch_ratio,specific_tension);

end

model.addComponent(metabolics)
model.finalizeConnections

modelProcessor = ModelProcessor(model);


modelProcessor.append(ModOpTendonComplianceDynamicsModeDGF('implicit'));


if m <3
    modelProcessor.append(ModOpIgnoreTendonCompliance());
end


problem.setModelProcessor(modelProcessor);



%% add metabolics
model = modelProcessor.process();


%% Goals
%% Symmetry (to permit simulating only one step)
symmetryGoal = MocoPeriodicityGoal('symmetryGoal');
problem.addGoal(symmetryGoal)

state=model.initSystem();
% model.realizeDynamics(state)

% Symmetric coordinate values (except for pelvis_tx) and speeds
for i = 1:model.getNumStateVariables()
    currentStateName = string(model.getStateVariableNames().getitem(i-1));
    if startsWith(currentStateName , '/jointset') %if it's part of the jointset
        
        if (contains(currentStateName,'_r') && ... %if it is a right joint,
                ~contains(currentStateName,'pelvis_rotation') && ...% exception for pelvis rotation which contains '_r'
                ~contains(currentStateName,'abduction') &&... %exception for abduction, which should be a negated state pair
                ~contains(currentStateName,'inversion'))  %exception for inversion, which should be a negated state pair
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_r','_l') );
            symmetryGoal.addStatePair(pair);        %pair between right joint initial time and left joint final time
        end
        if (contains(currentStateName,'_l') && ...              %if it is a left joint,
                ~contains(currentStateName,'pelvis_list')&&...  exception for pelvis list, which contains '_l'
                ~contains(currentStateName,'abduction') &&... %exception for abduction, which should be a negated state pair
                ~contains(currentStateName,'inversion'))        %exception for inversion, which should be a negated state pair
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_l','_r'));
            symmetryGoal.addStatePair(pair); %pair between left joint initial time and right joint final time
        end
        if (~contains(currentStateName,'_r') && ... %not a right sided joint
            ~contains(currentStateName,'_l') && ... %not a left sided joint
            ~contains(currentStateName,'pelvis_tx/value')  && ...   %not the pelvis translation
            ~contains(currentStateName,'/activation') && ...        %not anything that contains activation (this may be redundant because we're looking in the jointset)
            ~contains(currentStateName,'pelvis_rotation') && ...    %not pelvis rotation
            ~contains(currentStateName,'pelvis_list') && ...        %not pelvis list
            ~contains(currentStateName,'pelvis_tz'))                %not pelvis Tz
            symmetryGoal.addStatePair(MocoPeriodicityGoalPair(currentStateName)); %Left with pelvis tx_speed, pelvis ty val+speed, pelvis_tilt val+speed, all tails
        end
        if contains(currentStateName,'pelvis_list')
            symmetryGoal.addNegatedStatePair(MocoPeriodicityGoalPair(currentStateName)); %
        end
        if contains(currentStateName,'pelvis_rotation')
            symmetryGoal.addNegatedStatePair(MocoPeriodicityGoalPair(currentStateName));
        end
        if contains(currentStateName,'pelvis_tz')
            symmetryGoal.addNegatedStatePair(MocoPeriodicityGoalPair(currentStateName));
        end
% % %         if (contains(currentStateName,'_r') && ... %if it is a right joint,
% % %             contains(currentStateName,'inversion')) % if it is inversion
% % %             pair = MocoPeriodicityGoalPair(currentStateName, ...
% % %                            regexprep(currentStateName,'_r','_l') );
% % %             symmetryGoal.addNegatedStatePair(pair);        %pair between right joint initial time and left joint final time, value and speed
% % %         end
% % %         if (contains(currentStateName,'_l') && ... %if it is a left joint,
% % %             contains(currentStateName,'inversion')) % if it is toe inversion
% % %             pair = MocoPeriodicityGoalPair(currentStateName, ...
% % %                            regexprep(currentStateName,'_l','_r') );
% % %             symmetryGoal.addNegatedStatePair(pair);   %pair between left joint initial time and right joint final time, value and speed
% % %         end
% % %         if (contains(currentStateName,'_r') && ... %if it is a right joint,
% % %             contains(currentStateName,'abduction')) % if it is abduction
% % %             pair = MocoPeriodicityGoalPair(currentStateName, ...
% % %                            regexprep(currentStateName,'_r','_l') );
% % %             symmetryGoal.addNegatedStatePair(pair);        %pair between right joint initial time and left joint final time, value and speed
% % %         end
% % %         if (contains(currentStateName,'_l') && ... %if it is a left joint,
% % %             contains(currentStateName,'abduction')) % if it is toe abduction
% % %             pair = MocoPeriodicityGoalPair(currentStateName, ...
% % %                            regexprep(currentStateName,'_l','_r') );
% % %             symmetryGoal.addNegatedStatePair(pair);   %pair between left joint initial time and right joint final time, value and speed
% % %         end
    end
end

% Symmetric muscle activations
for i = 1:model.getNumStateVariables()
    currentStateName = string(model.getStateVariableNames().getitem(i-1));
    if endsWith(currentStateName,'/activation')
        if (contains(currentStateName,'_r') && ~contains(currentStateName,'pelvis_rotation')) %exception for rotation
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_r','_l'));
            symmetryGoal.addStatePair(pair);
        end
        if (contains(currentStateName,'_l') && ~contains(currentStateName,'pelvis_list')) %exception for list
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_l','_r'));
            symmetryGoal.addStatePair(pair);
        end
    end
end

% Symmetric normalized tendon force
for i = 1:model.getNumStateVariables()
    currentStateName = string(model.getStateVariableNames().getitem(i-1));
    if endsWith(currentStateName,'/normalized_tendon_force')
        if contains(currentStateName,'_r')
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_r','_l'));
            symmetryGoal.addStatePair(pair);
        end
        if contains(currentStateName,'_l')
            pair = MocoPeriodicityGoalPair(currentStateName, ...
                           regexprep(currentStateName,'_l','_r'));
            symmetryGoal.addStatePair(pair);
        end
    end
end




%% Symmetric controls
for i = 1:model.getNumControls()
    currentControlName = string(problem.createRep().createControlInfoNames().get(i-1));
    
        if contains(currentControlName,'_r')
            pair = MocoPeriodicityGoalPair(currentControlName, ...
                           regexprep(currentControlName,'_r','_l'));
            symmetryGoal.addControlPair(pair);
        end
        if contains(currentControlName,'_l')
            pair = MocoPeriodicityGoalPair(currentControlName, ...
                           regexprep(currentControlName,'_l','_r'));
            symmetryGoal.addControlPair(pair);
        end
end

%% Load empirical joint kinematics
target_stride_L = 2.3708; %meters, assuming 3 m/s following weishaupt
target_stride_T = target_stride_L/3; %in s

norm_kin = readtable('normalized_trot_kinematics_201timepoints_Back_ea.xlsx');

time = norm_kin{1:101,1}*target_stride_T/100 ;  %in s

joint_angle_data = [1 -1 1 -1 -1 1 -1].*norm_kin{:,2:end}; %joint angles in degrees
joint_angle_vels = gradient(joint_angle_data); %deg/s


jointnames = norm_kin.Properties.VariableNames(2:end);

for j = 1:length(jointnames)  %turn joint names into state names

    statenames{j}=['/jointset/' jointnames{j} '_r/' jointnames{j} '_angle_r/value'];

    if j == 1
        statenames{j}=strrep(statenames{j},'angle','flexion');
    elseif j > 3
        statenames{j}=strrep(statenames{j},'_r','_l');
    end

    if contains(statenames{j},'scap')
        statenames{j} = strrep(statenames{j},'scap','SCT');
    end
    
    
end

for j = 1:length(jointnames)
    
    
    if j<4
    statenames{j+(length(jointnames))} = strrep(statenames{j},'_r','_l');
    
    else
    statenames{j+(length(jointnames))} = strrep(statenames{j},'_l','_r');
    end
    
end

%% set up the joint angle values table
timevec  = StdVectorDouble(time);


statelabelsVal =  StdVectorString();
statelabelsSpeed = StdVectorString();
  for i = 1 : length(statenames)
   
    statelabelsVal.add(statenames{i});
    statelabelsSpeed.add(strrep(statenames{i},'value','speed'));
   
  end

statesTableVal = TimeSeriesTable()  ;
statesTableVal.addTableMetaDataString('inDegrees','yes')

statesTableVal.setColumnLabels(statelabelsVal);



 row = RowVector(length(statenames), NaN);
    % Fill row vector with data 
    for iRow = 1 : length(time) 
        for iCol = 1 : length(statenames) 
           % Get the row value from each field of the struct
           
           if iCol<=length(jointnames)
               
               row.set(iCol-1, joint_angle_data(iRow,iCol) );
               
           else
               
               row.set(iCol-1, joint_angle_data(iRow+100,iCol-7) );
           end
        end
        % Append the row vector to the opensim table
        statesTableVal.appendRow(iRow-1, row);
    end

% Set the Time Column values
timeColumn = statesTableVal.getIndependentColumn();
for i = 1 : length(time) 
      timeColumn.set(i-1, time(i));
end

%% Set up the joint angle speeds table

statesTableSpeed = TimeSeriesTable()  ;
statesTableSpeed.addTableMetaDataString('inDegrees','yes')

statesTableSpeed.setColumnLabels(statelabelsSpeed);

row = RowVector(length(statenames), NaN);
    % Fill row vector with data 
    for iRow = 1 : length(time) 
        for iCol = 1 : length(statenames) 
            
             if iCol<=length(jointnames)
            
           % Get the row value from each field of the struct
                row.set(iCol-1, joint_angle_vels(iRow,iCol) );
             else
                 row.set(iCol-1, joint_angle_vels(iRow+100,iCol-7) );
             end
       
        
        end
        % Append the row vector to the opensim table
        statesTableSpeed.appendRow(iRow-1, row);
    end

% Set the Time Column values
timeColumn = statesTableSpeed.getIndependentColumn();
for i = 1 : length(time) 
      timeColumn.set(i-1, time(i));
end



%% State tracking goal
TrackingGoal = MocoStateTrackingGoal('Joint_angles',10)
jointangles = TableProcessor(statesTableVal);
TrackingGoal.setReference(jointangles);
problem.addGoal(TrackingGoal)

%% State tracking goal
% % % TrackingGoalVel = MocoStateTrackingGoal('Joint_angular_velocities',0.1)
% % % jointvels = TableProcessor(statesTableSpeed);
% % % TrackingGoalVel.setReference(jointvels);
% % % problem.addGoal(TrackingGoalVel)


%% Prescribed average gait speed


speedGoal = MocoAverageSpeedGoal('speed');
problem.addGoal(speedGoal);
speedGoal.set_desired_average_speed(vel_desired);

%% Fatigue over distance
if contains(costtype,'fatigue')

effortGoal = MocoControlGoal('fatigue', 90/n_muscles );  %
problem.addGoal(effortGoal);
effortGoal.setExponent(3);
effortGoal.setDivideByDisplacement(true);
end

%% Metabolic cost goal;

if contains(costtype,'MCOT')

metGoal = MocoOutputGoal('MCOT',0.09);
problem.addGoal(metGoal);
metGoal.setOutputPath('/metabolic_cost|total_metabolic_rate');
metGoal.setDivideByDisplacement(true);
metGoal.setDivideByMass(true);

end



%% Coordinate bounds



% Values
pelvis_tilt_value = [-15*pi/180, 0*pi/180];
pelvis_tx_value = [0, 5];
pelvis_ty_value = [0.95, 1.3];


SCT_angle_value = [-15*pi/180, 20*pi/180];
shoulder_angle_value = [-20*pi/180, 35*pi/180];
elbow_angle_value = [-20*pi/180, 55*pi/180];
wrist_angle_value = [-110*pi/180, 0*pi/180];

hip_flexion_value = [-25*pi/180, 45*pi/180];
knee_angle_value = [-50*pi/180, 25*pi/180];
ankle_angle_value = [-10*pi/180, 55*pi/180];

% Speeds
pelvis_tilt_speed = [-5, 5] ;
pelvis_tx_speed = [vel_desired/2, 2*vel_desired];
pelvis_ty_speed = [-2, 2]  ;

SCT_angle_speed = [-5, 5]+ [-5, 5];
shoulder_angle_speed = [-10, 10]+ [-5, 5];
elbow_angle_speed = [-10, 10] + [-5, 5];
wrist_angle_speed = [-15, 15]+ [-10, 10];


hip_flexion_speed = [-10, 10]+ [-5, 5];
knee_angle_speed = [-10, 10]+ [-5, 5];
ankle_angle_speed = [-15, 15]+ [-10, 10];


stride_time = 0.548 + 0.7268/vel_desired; %based on Weishaupt 2010, trot
stride_time_SD = 0.234/vel_desired; 

half_stride_time = stride_time/2;
half_stride_time_SD = stride_time_SD/2;

problem.setTimeBounds(0, [half_stride_time - half_stride_time_SD, half_stride_time + half_stride_time_SD]);



%problem.setStateInfo('/jointset/groundPelvis/pelvis_list/value', [-15*pi/180, 15*pi/180]);%Rx
%problem.setStateInfo('/jointset/groundPelvis/pelvis_rotation/value', [-6*pi/180, 6*pi/180]);%Ry
problem.setStateInfo('/jointset/groundPelvis/pelvis_tilt/value', pelvis_tilt_value);%Rz was -10

problem.setStateInfo('/jointset/groundPelvis/pelvis_tx/value', pelvis_tx_value);
problem.setStateInfo('/jointset/groundPelvis/pelvis_ty/value', pelvis_ty_value); %
%.setStateInfo('/jointset/groundPelvis/pelvis_tz/value', [-0.5, 0.5]);


problem.setStateInfo('/jointset/SCT_r/SCT_angle_r/value',SCT_angle_value);
problem.setStateInfo('/jointset/SCT_l/SCT_angle_l/value',SCT_angle_value);

problem.setStateInfo('/jointset/shoulder_r/shoulder_angle_r/value',shoulder_angle_value);
problem.setStateInfo('/jointset/shoulder_l/shoulder_angle_l/value',shoulder_angle_value);

problem.setStateInfo('/jointset/elbow_r/elbow_angle_r/value',elbow_angle_value);
problem.setStateInfo('/jointset/elbow_l/elbow_angle_l/value',elbow_angle_value);

problem.setStateInfo('/jointset/wrist_r/wrist_angle_r/value',wrist_angle_value);
problem.setStateInfo('/jointset/wrist_l/wrist_angle_l/value',wrist_angle_value);

problem.setStateInfo('/jointset/hip_r/hip_flexion_r/value', hip_flexion_value); %was 25 85 %was 55 & 75, then 95
problem.setStateInfo('/jointset/hip_l/hip_flexion_l/value', hip_flexion_value);

problem.setStateInfo('/jointset/knee_r/knee_angle_r/value',knee_angle_value); %was -110
problem.setStateInfo('/jointset/knee_l/knee_angle_l/value',knee_angle_value);


problem.setStateInfo('/jointset/ankle_r/ankle_angle_r/value',ankle_angle_value);
problem.setStateInfo('/jointset/ankle_l/ankle_angle_l/value',ankle_angle_value);



%% speeds

% problem.setStateInfo('/jointset/groundPelvis/pelvis_list/speed', [-1, 1]*3); %Rx
% problem.setStateInfo('/jointset/groundPelvis/pelvis_rotation/speed', [-1, 1]); %Ry
problem.setStateInfo('/jointset/groundPelvis/pelvis_tilt/speed', pelvis_tilt_speed);  %Rz

problem.setStateInfo('/jointset/groundPelvis/pelvis_tx/speed', pelvis_tx_speed);
problem.setStateInfo('/jointset/groundPelvis/pelvis_ty/speed', pelvis_ty_speed);
% problem.setStateInfo('/jointset/groundPelvis/pelvis_tz/speed', [-1, 1]);

problem.setStateInfo('/jointset/SCT_r/SCT_angle_r/speed',SCT_angle_speed);
problem.setStateInfo('/jointset/SCT_l/SCT_angle_l/speed',SCT_angle_speed);

problem.setStateInfo('/jointset/shoulder_r/shoulder_angle_r/speed',shoulder_angle_speed);
problem.setStateInfo('/jointset/shoulder_l/shoulder_angle_l/speed',shoulder_angle_speed);

problem.setStateInfo('/jointset/elbow_r/elbow_angle_r/speed',elbow_angle_speed);
problem.setStateInfo('/jointset/elbow_l/elbow_angle_l/speed',elbow_angle_speed);

problem.setStateInfo('/jointset/wrist_r/wrist_angle_r/speed',wrist_angle_speed);
problem.setStateInfo('/jointset/wrist_l/wrist_angle_l/speed',wrist_angle_speed);

problem.setStateInfo('/jointset/hip_l/hip_flexion_l/speed',hip_flexion_speed); %was 10
problem.setStateInfo('/jointset/hip_r/hip_flexion_r/speed',hip_flexion_speed);

problem.setStateInfo('/jointset/knee_r/knee_angle_r/speed',knee_angle_speed); %was 20
problem.setStateInfo('/jointset/knee_l/knee_angle_l/speed',knee_angle_speed);

problem.setStateInfo('/jointset/ankle_r/ankle_angle_r/speed',ankle_angle_speed);
problem.setStateInfo('/jointset/ankle_l/ankle_angle_l/speed',ankle_angle_speed);


%% Configure the solver
% ====================
solver = study.initCasADiSolver();
nodes = 50;
solver.set_num_mesh_intervals(nodes);
solver.set_verbosity(2);
solver.set_optim_solver('ipopt');
solver.set_optim_convergence_tolerance(1e-3);
solver.set_optim_constraint_tolerance(1e-4);
%solver.set_output_interval(250);
solver.set_optim_max_iterations(5000);
parallel_cores= 17
solver.set_parallel(parallel_cores);

if (m==2|m==4)
    solver.set_multibody_dynamics_mode('implicit');
    solver.set_minimize_implicit_multibody_accelerations(true);
    solver.set_implicit_multibody_accelerations_weight(0.000045 *1/DoF / vel_desired /2)
    
end

% Better conditioning of the problem by minimizing derivatives of tendon
% force
solver.set_minimize_implicit_auxiliary_derivatives(true)
solver.set_implicit_auxiliary_derivatives_weight(0.1250 * 1/n_muscles / vel_desired/5/2)



%% set initial guess
    
 vel_desired == 3  %load an optimal solution with manually flipped forelimb states
    
    
    guess_name = '17D50MHorse_TrotTrackingSim_previousTrackingSim_vmax6.6_0.125_fatigueMCOT0.1disp_3'; %load a previously converged tracking sim, but we'll overwrite the joint angles in the next step

    guess = MocoTrajectory([pwd IG_directory guess_name '.sto'])
    
    guess.setState('/jointset/groundPelvis/pelvis_tilt/value' ,guess.getStateMat('/jointset/groundPelvis/pelvis_tilt/value')-deg2rad(0));%pitch the guess forward to equalize fore-hind DF

    for st = 0:(statesTableVal.getNumColumns -1)  %set the measured kinematics as the initial guess

        guess.setState(statesTableVal.getColumnLabel(st),deg2rad(statesTableVal.getDependentColumnAtIndex(st).getAsMat));
        guess.setState(statesTableSpeed.getColumnLabel(st),deg2rad(statesTableSpeed.getDependentColumnAtIndex(st).getAsMat));
        
    end

guess.write('kinematics_as_initialguess.sto')




solver.setGuess(guess)



%% Solve problem
% =============
gaitPredictionSolution = study.solve();

%% if it didn't converge, name it differently but still continue the script



if gaitPredictionSolution.success()== 0
    gaitPredictionSolution.unseal();
    filename=[modeltype '_' type num2str(vel_desired) '_notconverged'];
else
    filename=[modeltype '_' type num2str(vel_desired)];
end
gaitPredictionSolution.write([pwd directory filename '.sto']);

%% Generate a full stride
fullStride = opensimMoco.createPeriodicTrajectory(gaitPredictionSolution);
fullStride.write([pwd directory filename '_periodic.sto']);


%% Custom data processing script
Data = extract_solution_data_horse_v9(model,study,fullStride);

%% Add the cost function terms

for o=1:gaitPredictionSolution.getObjectiveTermNames.size()
    Data.costFunctionTerms{o,1} = gaitPredictionSolution.getObjectiveTermNames.get(o-1);
    Data.cost(o,1) = gaitPredictionSolution.getObjectiveTermByIndex(o-1);
end


%%


Data.type = type;
Data.coordinatebounds.values = [pelvis_tilt_value;
    pelvis_tx_value;
    pelvis_ty_value;
    SCT_angle_value;
    shoulder_angle_value;
    elbow_angle_value;
    wrist_angle_value;
    hip_flexion_value;
    knee_angle_value;
    ankle_angle_value];

Data.coordinatebounds.speeds = [pelvis_tilt_speed;
    pelvis_tx_speed;
    pelvis_ty_speed;
    SCT_angle_speed;
    shoulder_angle_speed;
    elbow_angle_speed;
    wrist_angle_speed;
    hip_flexion_speed;
    knee_angle_speed;
    ankle_angle_speed];

Data.coordinatebounds.names = {'pelvis tilt';'pelvis tx';'pelvis ty';'SCT angle';'shoulder angle';...
    'elbow angle';'wrist angle';'hip flexion';'knee angle';'ankle angle'};
save([pwd directory filename '_data.mat'],'-struct','Data');

if exist('Datadump')
    Datadump{end+1} = Data;

else
    Datadump{1} = Data;
end


end
end
end


plot_horse_data_v3(Datadump{end},'hind_left')

toc
